package cache

import (
	"context"
	"fmt"
	"r3/cache/cache_credential"
	"r3/login/login_metaMap"
	"r3/login/login_roleAssign"
	"r3/types"
	"r3/types/constants"
	"sync"

	"github.com/jackc/pgx/v5"
)

var (
	ldap_mx   sync.RWMutex
	ldapIdMap map[int64]types.Ldap
)

func GetLdapIdMap() map[int64]types.Ldap {
	ldap_mx.RLock()
	defer ldap_mx.RUnlock()
	return ldapIdMap
}

func GetLdap(id int64) (types.Ldap, error) {
	ldap_mx.RLock()
	defer ldap_mx.RUnlock()

	ldap, exists := ldapIdMap[id]
	if !exists {
		return ldap, fmt.Errorf("unknown LDAP connection ID %d", id)
	}
	return ldap, nil
}

func LoadLdapMap_tx(ctx context.Context, tx pgx.Tx) error {
	ldap_mx.Lock()
	defer ldap_mx.Unlock()

	ldapIdMap = make(map[int64]types.Ldap)
	cache_credential.ResetLdap()

	rows, err := tx.Query(ctx, `
		SELECT id, login_template_id, name, host, port, bind_user_dn, search_class, search_dn,
			filter_dn_exclude, filter_dn_include, key_attribute, login_attribute, member_attribute,
			assign_roles, ms_ad_ext, starttls, tls, tls_verify, migrate_by_name
		FROM instance.ldap
		ORDER BY name ASC
	`)
	if err != nil {
		return err
	}
	defer rows.Close()

	for rows.Next() {
		var l types.Ldap
		var m types.LoginMeta
		if err := rows.Scan(&l.Id, &l.LoginTemplateId, &l.Name, &l.Host, &l.Port, &l.BindUserDn,
			&l.SearchClass, &l.SearchDn, &l.FilterDnExclude, &l.FilterDnInclude, &l.KeyAttribute,
			&l.LoginAttribute, &l.MemberAttribute, &l.AssignRoles, &l.MsAdExt, &l.Starttls, &l.Tls,
			&l.TlsVerify, &l.MigrateByName); err != nil {

			return err
		}
		if l.FilterDnExclude == nil {
			l.FilterDnExclude = make([]string, 0)
		}
		if l.FilterDnInclude == nil {
			l.FilterDnInclude = make([]string, 0)
		}
		l.LoginMetaMap = m

		ldapIdMap[l.Id] = l
	}
	rows.Close()

	for id, l := range ldapIdMap {
		l.LoginMetaMap, err = login_metaMap.Get_tx(ctx, tx, constants.DbLoginProviderLdap, l.Id)
		if err != nil {
			return err
		}
		l.LoginRolesAssign, err = login_roleAssign.Get_tx(ctx, tx, constants.DbLoginProviderLdap, id)
		if err != nil {
			return err
		}
		ldapIdMap[id] = l
	}
	return nil
}
