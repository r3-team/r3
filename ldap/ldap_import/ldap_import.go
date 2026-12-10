package ldap_import

import (
	"encoding/base64"
	"errors"
	"fmt"
	"r3/cache"
	"r3/config"
	"r3/ldap/ldap_conn"
	"r3/log"
	"r3/login"
	"r3/login/login_metaMap"
	"r3/types"
	"slices"
	"strings"
	"unicode/utf8"

	goldap "github.com/go-ldap/ldap/v3"
	"github.com/gofrs/uuid/v5"
)

type loginType struct {
	active  bool
	name    string
	meta    types.LoginMeta
	roleIds []uuid.UUID
}

var (
	msAdExtDisabledAtrFlags = []string{"514", "546", "66050",
		"66082", "262658", "262690", "328194", "328226"}
	pageSize uint32 = 30
)

func RunAll() error {
	ldapIdMap := cache.GetLdapIdMap()

	if len(ldapIdMap) != 0 && !config.GetLicenseActive() {
		log.Warning(log.ContextLdap, "skipping run", errors.New("no valid license"))
		return nil
	}

	for _, ldap := range ldapIdMap {
		if err := run(ldap.Id); err != nil {
			return err
		}
	}
	return nil
}

func run(ldapId int64) error {

	ldapConn, ldap, err := ldap_conn.ConnectAndBind(ldapId)
	if err != nil {
		return err
	}
	defer ldapConn.Close()

	// define attributes to lookup and filters to apply
	attributes := []string{"dn", ldap.KeyAttribute, ldap.LoginAttribute}

	// MS AD, add user account control (currently for account (de)activation)
	if ldap.MsAdExt {
		attributes = append(attributes, "userAccountControl")
	}

	// add login meta attributes
	attributes = append(attributes, getAttributesForLoginMeta(ldap.LoginMetaMap)...)

	// MS AD: we have two choices to lookup nested groups
	// 1. lookup memberships of user (member attribute with LDAP_MATCHING_RULE_IN_CHAIN)
	//  -> 1 request to get all users and 1 request per user
	//   (lots of LDAP requests, little memory overhead as each user can be processed individually)
	// 2. lookup members of group (memberOf attribute with LDAP_MATCHING_RULE_IN_CHAIN)
	//  -> 1 request per group
	//   (few LDAP requests, large memory overhead as we need to collect all groups per user for all users)
	// We work with option 2 for now (1 LDAP request per group, keep users in memory until done)

	// keeping 1 million logins in memory with 3 role IDs each, uses ~300MB RAM
	// simulation ran: 2020-05-19, go 1.14.2
	logins := make(map[string]loginType) // key: key LDAP attribute

	// LDAP auto role assignment removes existing roles from user, defining no roles here would remove all access
	if ldap.AssignRoles && len(ldap.LoginRolesAssign) == 0 {
		return errors.New("no roles are defined for assignment by LDAP group")
	}

	// if LDAP auto role assignment is disabled, remove defined role assignments (do not need to be queried)
	if !ldap.AssignRoles && len(ldap.LoginRolesAssign) != 0 {
		ldap.LoginRolesAssign = make([]types.LoginRoleAssign, 0)
	}

	// to get users with and without roles, we need multiple queries
	// * query of users in membership of each defined group DN (for role assignment)
	// * query of just users (without we´d loose users that have no defined group DN assigned)
	ldap.LoginRolesAssign = append(ldap.LoginRolesAssign, types.LoginRoleAssign{}) // empty group DN

	for _, role := range ldap.LoginRolesAssign {

		filters := fmt.Sprintf("(&(objectClass=%s))", ldap.SearchClass)

		// set filters to search for group DN if role assignment is active
		// group DN is empty if just users are queried
		if ldap.AssignRoles && role.SearchString != "" {

			if ldap.MsAdExt {
				filters = fmt.Sprintf("(&(objectClass=%s)(%s:1.2.840.113556.1.4.1941:=%s))",
					ldap.SearchClass, ldap.MemberAttribute, role.SearchString)
			} else {
				filters = fmt.Sprintf("(&(objectClass=%s)(%s=%s))",
					ldap.SearchClass, ldap.MemberAttribute, role.SearchString)
			}
		}

		// paged LDAP request
		pagingControl := goldap.NewControlPaging(pageSize)
		controls := []goldap.Control{pagingControl}
		for {
			log.Info(log.ContextLdap, fmt.Sprintf("querying '%s': '%s' in '%s'",
				ldap.Name, filters, ldap.SearchDn))

			response, err := ldapConn.Search(goldap.NewSearchRequest(
				ldap.SearchDn,
				goldap.ScopeWholeSubtree,
				goldap.DerefAlways, 0, 0, false,
				filters,
				attributes,
				controls))

			if err != nil {
				return err
			}

			for _, entry := range response.Entries {
				loginName := entry.GetAttributeValue(ldap.LoginAttribute)

				// key attribute is used to uniquely identify a user
				// MS AD uses binary for some (like objectGUID), encode base64 if invalid UTF8
				var key string
				keyRaw := entry.GetRawAttributeValue(ldap.KeyAttribute)
				if utf8.Valid(keyRaw) {
					key = string(keyRaw)
				} else {
					key = fmt.Sprintf(base64.StdEncoding.EncodeToString(keyRaw))
				}

				// filter by DNs
				if len(ldap.FilterDnExclude) != 0 {
					isExcluded := false
					for _, f := range ldap.FilterDnExclude {
						if strings.HasSuffix(entry.DN, f) {
							log.Info(log.ContextLdap, fmt.Sprintf("login '%s' (DN: %s) is excluded by DN blacklist: %s", loginName, entry.DN, f))
							isExcluded = true
							break
						}
					}
					if isExcluded {
						continue
					}
				}
				if len(ldap.FilterDnInclude) != 0 {
					isIncluded := false
					for _, f := range ldap.FilterDnInclude {
						if strings.HasSuffix(entry.DN, f) {
							isIncluded = true
							break
						}
					}
					if !isIncluded {
						log.Info(log.ContextLdap, fmt.Sprintf("login '%s' (DN: %s) is not included in any DN whitelist", loginName, entry.DN))
						continue
					}
				}

				l, exists := logins[key]
				if !exists {
					l = loginType{}
					l.active = true
					l.roleIds = make([]uuid.UUID, 0)
				}
				l.name = loginName

				if ldap.MsAdExt {
					for _, value := range entry.GetAttributeValues("userAccountControl") {
						if slices.Contains(msAdExtDisabledAtrFlags, value) {
							l.active = false
						}
					}
				}

				// apply meta data values from LDAP entry
				entryValueMap := make(map[string]any)
				for _, attr := range entry.Attributes {
					entryValueMap[attr.Name] = entry.GetAttributeValue(attr.Name)
				}
				l.meta = login_metaMap.ReadMetaFromMapIf(ldap.LoginMetaMap, entryValueMap)

				// role ID is empty if just users are queried
				if ldap.AssignRoles && role.RoleId != uuid.Nil && !slices.Contains(l.roleIds, role.RoleId) {
					l.roleIds = append(l.roleIds, role.RoleId)
				}
				logins[key] = l
			}

			// to prepare the next request, we check if the response
			//  contains another ControlPaging object and a not-empty cookie and
			//  copy that cookie into our pagingControl object:
			updatedControl := goldap.FindControl(response.Controls, goldap.ControlTypePaging)
			if ctrl, ok := updatedControl.(*goldap.ControlPaging); ctrl != nil && ok && len(ctrl.Cookie) != 0 {
				pagingControl.SetCookie(ctrl.Cookie)
				continue
			}

			// no new paging information is available or the cookie is empty, done
			break
		}
	}

	// import logins
	for key, l := range logins {
		log.Info(log.ContextLdap, fmt.Sprintf("processing login '%s' (key: %s, roles: %d)", l.name, key, len(l.roleIds)))

		if err := login.SetLdapLogin(ldap, key, l.name, l.active, l.meta, l.roleIds); err != nil {
			log.Warning(log.ContextLdap, fmt.Sprintf("failed to import login '%s'", l.name), err)
			continue
		}
	}

	log.Info(log.ContextLdap, fmt.Sprintf("finished login import for '%s'", ldap.Name))
	return nil
}

func getAttributesForLoginMeta(loginMetaMap types.LoginMeta) []string {
	atrs := make([]string, 0)

	if loginMetaMap.Department != "" {
		atrs = append(atrs, loginMetaMap.Department)
	}
	if loginMetaMap.Division != "" {
		atrs = append(atrs, loginMetaMap.Division)
	}
	if loginMetaMap.Email != "" {
		atrs = append(atrs, loginMetaMap.Email)
	}
	if loginMetaMap.EmployeeNumber != "" {
		atrs = append(atrs, loginMetaMap.EmployeeNumber)
	}
	if loginMetaMap.EmployeePosition != "" {
		atrs = append(atrs, loginMetaMap.EmployeePosition)
	}
	if loginMetaMap.EmployeeTitle != "" {
		atrs = append(atrs, loginMetaMap.EmployeeTitle)
	}
	if loginMetaMap.Gender != "" {
		atrs = append(atrs, loginMetaMap.Gender)
	}
	if loginMetaMap.Location != "" {
		atrs = append(atrs, loginMetaMap.Location)
	}
	if loginMetaMap.NameDisplay != "" {
		atrs = append(atrs, loginMetaMap.NameDisplay)
	}
	if loginMetaMap.NameFore != "" {
		atrs = append(atrs, loginMetaMap.NameFore)
	}
	if loginMetaMap.NameInitials != "" {
		atrs = append(atrs, loginMetaMap.NameInitials)
	}
	if loginMetaMap.NameMiddle != "" {
		atrs = append(atrs, loginMetaMap.NameMiddle)
	}
	if loginMetaMap.NameSur != "" {
		atrs = append(atrs, loginMetaMap.NameSur)
	}
	if loginMetaMap.Notes != "" {
		atrs = append(atrs, loginMetaMap.Notes)
	}
	if loginMetaMap.Organization != "" {
		atrs = append(atrs, loginMetaMap.Organization)
	}
	if loginMetaMap.PhoneFax != "" {
		atrs = append(atrs, loginMetaMap.PhoneFax)
	}
	if loginMetaMap.PhoneLandline != "" {
		atrs = append(atrs, loginMetaMap.PhoneLandline)
	}
	if loginMetaMap.PhoneMobile != "" {
		atrs = append(atrs, loginMetaMap.PhoneMobile)
	}
	if loginMetaMap.Text1 != "" {
		atrs = append(atrs, loginMetaMap.Text1)
	}
	if loginMetaMap.Text2 != "" {
		atrs = append(atrs, loginMetaMap.Text2)
	}
	if loginMetaMap.Text3 != "" {
		atrs = append(atrs, loginMetaMap.Text3)
	}
	if loginMetaMap.Text4 != "" {
		atrs = append(atrs, loginMetaMap.Text4)
	}
	if loginMetaMap.Text5 != "" {
		atrs = append(atrs, loginMetaMap.Text5)
	}
	if loginMetaMap.Text6 != "" {
		atrs = append(atrs, loginMetaMap.Text6)
	}
	if loginMetaMap.Text7 != "" {
		atrs = append(atrs, loginMetaMap.Text7)
	}
	if loginMetaMap.Text8 != "" {
		atrs = append(atrs, loginMetaMap.Text8)
	}
	if loginMetaMap.Text9 != "" {
		atrs = append(atrs, loginMetaMap.Text9)
	}
	if loginMetaMap.Text10 != "" {
		atrs = append(atrs, loginMetaMap.Text10)
	}
	return atrs
}
