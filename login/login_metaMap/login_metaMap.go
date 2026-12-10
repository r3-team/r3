package login_metaMap

import (
	"context"
	"fmt"
	"r3/types"
	"r3/types/constants"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
)

func Get_tx(ctx context.Context, tx pgx.Tx, loginProvider types.DbSchemaInstance, loginProviderId int64) (types.LoginMeta, error) {

	var m types.LoginMeta
	if !slices.Contains(constants.DbLoginProviderMetaMap, loginProvider) {
		return m, fmt.Errorf("invalid login provider '%s' to access login meta map", loginProvider)
	}

	err := tx.QueryRow(ctx, fmt.Sprintf(`
		SELECT
			department, division, email,
			employee_number, employee_position, employee_title, gender, location,
			name_display, name_fore, name_initials, name_middle, name_sur,
			notes, organization, phone_fax, phone_landline, phone_mobile,
			text1, text2, text3, text4, text5, text6, text7, text8, text9, text10
		FROM instance.login_meta_map
		WHERE %s_id = $1
	`, loginProvider), loginProviderId).Scan(
		&m.Department, &m.Division, &m.Email,
		&m.EmployeeNumber, &m.EmployeePosition, &m.EmployeeTitle, &m.Gender, &m.Location,
		&m.NameDisplay, &m.NameFore, &m.NameInitials, &m.NameMiddle, &m.NameSur,
		&m.Notes, &m.Organization, &m.PhoneFax, &m.PhoneLandline, &m.PhoneMobile,
		&m.Text1, &m.Text2, &m.Text3, &m.Text4, &m.Text5, &m.Text6, &m.Text7, &m.Text8, &m.Text9, &m.Text10)

	if err != nil && err != pgx.ErrNoRows {
		// empty result is valid
		return m, err
	}
	return m, nil
}

func Set_tx(ctx context.Context, tx pgx.Tx, loginProvider types.DbSchemaInstance, loginProviderId int64, m types.LoginMeta) error {

	if !slices.Contains(constants.DbLoginProviderMetaMap, loginProvider) {
		return fmt.Errorf("invalid login provider '%s' to access login meta map", loginProvider)
	}

	// trim whitespaces from fields
	m.Department = strings.TrimSpace(m.Department)
	m.Division = strings.TrimSpace(m.Division)
	m.Email = strings.TrimSpace(m.Email)
	m.EmployeeNumber = strings.TrimSpace(m.EmployeeNumber)
	m.EmployeePosition = strings.TrimSpace(m.EmployeePosition)
	m.EmployeeTitle = strings.TrimSpace(m.EmployeeTitle)
	m.Gender = strings.TrimSpace(m.Gender)
	m.Location = strings.TrimSpace(m.Location)
	m.NameDisplay = strings.TrimSpace(m.NameDisplay)
	m.NameInitials = strings.TrimSpace(m.NameInitials)
	m.NameMiddle = strings.TrimSpace(m.NameMiddle)
	m.NameFore = strings.TrimSpace(m.NameFore)
	m.NameSur = strings.TrimSpace(m.NameSur)
	m.Notes = strings.TrimSpace(m.Notes)
	m.Organization = strings.TrimSpace(m.Organization)
	m.PhoneFax = strings.TrimSpace(m.PhoneFax)
	m.PhoneLandline = strings.TrimSpace(m.PhoneLandline)
	m.PhoneMobile = strings.TrimSpace(m.PhoneMobile)
	m.Text1 = strings.TrimSpace(m.Text1)
	m.Text2 = strings.TrimSpace(m.Text2)
	m.Text3 = strings.TrimSpace(m.Text3)
	m.Text4 = strings.TrimSpace(m.Text4)
	m.Text5 = strings.TrimSpace(m.Text5)
	m.Text6 = strings.TrimSpace(m.Text6)
	m.Text7 = strings.TrimSpace(m.Text7)
	m.Text8 = strings.TrimSpace(m.Text8)
	m.Text9 = strings.TrimSpace(m.Text9)
	m.Text10 = strings.TrimSpace(m.Text10)

	_, err := tx.Exec(ctx, fmt.Sprintf(`
		INSERT INTO instance.login_meta_map (
			%s_id, department, division, email, employee_number, employee_position, employee_title,
			gender, location, name_display, name_fore, name_initials, name_middle, name_sur,
			notes, organization, phone_fax, phone_landline, phone_mobile,
			text1, text2, text3, text4, text5, text6, text7, text8, text9, text10)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,
			$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29)
		ON CONFLICT (%s_id) DO UPDATE
		SET department = $2, division = $3, email = $4, employee_number = $5, employee_position = $6, employee_title = $7,
			gender = $8, location = $9, name_display = $10, name_fore = $11, name_initials = $12, name_middle = $13, name_sur = $14,
			notes = $15, organization = $16, phone_fax = $17, phone_landline = $18, phone_mobile = $19,
			text1 = $20, text2 = $21, text3 = $22, text4 = $23, text5 = $24, text6 = $25, text7 = $26, text8 = $27, text9 = $28, text10 = $29
	`, loginProvider, loginProvider),
		loginProviderId, m.Department, m.Division, m.Email, m.EmployeeNumber, m.EmployeePosition, m.EmployeeTitle,
		m.Gender, m.Location, m.NameDisplay, m.NameFore, m.NameInitials, m.NameMiddle, m.NameSur,
		m.Notes, m.Organization, m.PhoneFax, m.PhoneLandline, m.PhoneMobile,
		m.Text1, m.Text2, m.Text3, m.Text4, m.Text5, m.Text6, m.Text7, m.Text8, m.Text9, m.Text10)

	return err
}

// for every meta field mapped, check if there is any difference between old and new login meta data
// returns updated login meta data and TRUE if a change occured
func UpdateChangedMeta(metaMap types.LoginMeta, metaOld types.LoginMeta, metaNew types.LoginMeta) (types.LoginMeta, bool) {
	updated := false
	if metaMap.Department != "" && metaNew.Department != metaOld.Department {
		metaOld.Department = metaNew.Department
		updated = true
	}
	if metaMap.Division != "" && metaNew.Division != metaOld.Division {
		metaOld.Division = metaNew.Division
		updated = true
	}
	if metaMap.Email != "" && metaNew.Email != metaOld.Email {
		metaOld.Email = metaNew.Email
		updated = true
	}
	if metaMap.EmployeeNumber != "" && metaNew.EmployeeNumber != metaOld.EmployeeNumber {
		metaOld.EmployeeNumber = metaNew.EmployeeNumber
		updated = true
	}
	if metaMap.EmployeePosition != "" && metaNew.EmployeePosition != metaOld.EmployeePosition {
		metaOld.EmployeePosition = metaNew.EmployeePosition
		updated = true
	}
	if metaMap.EmployeeTitle != "" && metaNew.EmployeeTitle != metaOld.EmployeeTitle {
		metaOld.EmployeeTitle = metaNew.EmployeeTitle
		updated = true
	}
	if metaMap.Gender != "" && metaNew.Gender != metaOld.Gender {
		metaOld.Gender = metaNew.Gender
		updated = true
	}
	if metaMap.Location != "" && metaNew.Location != metaOld.Location {
		metaOld.Location = metaNew.Location
		updated = true
	}
	if metaMap.NameDisplay != "" && metaNew.NameDisplay != metaOld.NameDisplay {
		metaOld.NameDisplay = metaNew.NameDisplay
		updated = true
	}
	if metaMap.NameFore != "" && metaNew.NameFore != metaOld.NameFore {
		metaOld.NameFore = metaNew.NameFore
		updated = true
	}
	if metaMap.NameInitials != "" && metaNew.NameInitials != metaOld.NameInitials {
		metaOld.NameInitials = metaNew.NameInitials
		updated = true
	}
	if metaMap.NameMiddle != "" && metaNew.NameMiddle != metaOld.NameMiddle {
		metaOld.NameMiddle = metaNew.NameMiddle
		updated = true
	}
	if metaMap.NameSur != "" && metaNew.NameSur != metaOld.NameSur {
		metaOld.NameSur = metaNew.NameSur
		updated = true
	}
	if metaMap.Notes != "" && metaNew.Notes != metaOld.Notes {
		metaOld.Notes = metaNew.Notes
		updated = true
	}
	if metaMap.Organization != "" && metaNew.Organization != metaOld.Organization {
		metaOld.Organization = metaNew.Organization
		updated = true
	}
	if metaMap.PhoneFax != "" && metaNew.PhoneFax != metaOld.PhoneFax {
		metaOld.PhoneFax = metaNew.PhoneFax
		updated = true
	}
	if metaMap.PhoneLandline != "" && metaNew.PhoneLandline != metaOld.PhoneLandline {
		metaOld.PhoneLandline = metaNew.PhoneLandline
		updated = true
	}
	if metaMap.PhoneMobile != "" && metaNew.PhoneMobile != metaOld.PhoneMobile {
		metaOld.PhoneMobile = metaNew.PhoneMobile
		updated = true
	}
	if metaMap.Text1 != "" && metaNew.Text1 != metaOld.Text1 {
		metaOld.Text1 = metaNew.Text1
		updated = true
	}
	if metaMap.Text2 != "" && metaNew.Text2 != metaOld.Text2 {
		metaOld.Text2 = metaNew.Text2
		updated = true
	}
	if metaMap.Text3 != "" && metaNew.Text3 != metaOld.Text3 {
		metaOld.Text3 = metaNew.Text3
		updated = true
	}
	if metaMap.Text4 != "" && metaNew.Text4 != metaOld.Text4 {
		metaOld.Text4 = metaNew.Text4
		updated = true
	}
	if metaMap.Text5 != "" && metaNew.Text5 != metaOld.Text5 {
		metaOld.Text5 = metaNew.Text5
		updated = true
	}
	if metaMap.Text6 != "" && metaNew.Text6 != metaOld.Text6 {
		metaOld.Text6 = metaNew.Text6
		updated = true
	}
	if metaMap.Text7 != "" && metaNew.Text7 != metaOld.Text7 {
		metaOld.Text7 = metaNew.Text7
		updated = true
	}
	if metaMap.Text8 != "" && metaNew.Text8 != metaOld.Text8 {
		metaOld.Text8 = metaNew.Text8
		updated = true
	}
	if metaMap.Text9 != "" && metaNew.Text9 != metaOld.Text9 {
		metaOld.Text9 = metaNew.Text9
		updated = true
	}
	if metaMap.Text10 != "" && metaNew.Text10 != metaOld.Text10 {
		metaOld.Text10 = metaNew.Text10
		updated = true
	}
	return metaOld, updated
}

func ReadMetaFromMapIf(metaMap types.LoginMeta, dataIf map[string]interface{}) types.LoginMeta {
	var metaNew types.LoginMeta

	if metaMap.Department != "" {
		if v, ok := dataIf[metaMap.Department]; ok {
			if s, ok := v.(string); ok {
				metaNew.Department = s
			}
		}
	}
	if metaMap.Division != "" {
		if v, ok := dataIf[metaMap.Division]; ok {
			if s, ok := v.(string); ok {
				metaNew.Division = s
			}
		}
	}
	if metaMap.Email != "" {
		if v, ok := dataIf[metaMap.Email]; ok {
			if s, ok := v.(string); ok {
				metaNew.Email = s
			}
		}
	}
	if metaMap.EmployeeNumber != "" {
		if v, ok := dataIf[metaMap.EmployeeNumber]; ok {
			if s, ok := v.(string); ok {
				metaNew.EmployeeNumber = s
			}
		}
	}
	if metaMap.EmployeePosition != "" {
		if v, ok := dataIf[metaMap.EmployeePosition]; ok {
			if s, ok := v.(string); ok {
				metaNew.EmployeePosition = s
			}
		}
	}
	if metaMap.EmployeeTitle != "" {
		if v, ok := dataIf[metaMap.EmployeeTitle]; ok {
			if s, ok := v.(string); ok {
				metaNew.EmployeeTitle = s
			}
		}
	}
	if metaMap.Gender != "" {
		if v, ok := dataIf[metaMap.Gender]; ok {
			if s, ok := v.(string); ok {
				metaNew.Gender = s
			}
		}
	}
	if metaMap.Location != "" {
		if v, ok := dataIf[metaMap.Location]; ok {
			if s, ok := v.(string); ok {
				metaNew.Location = s
			}
		}
	}
	if metaMap.NameDisplay != "" {
		if v, ok := dataIf[metaMap.NameDisplay]; ok {
			if s, ok := v.(string); ok {
				metaNew.NameDisplay = s
			}
		}
	}
	if metaMap.NameFore != "" {
		if v, ok := dataIf[metaMap.NameFore]; ok {
			if s, ok := v.(string); ok {
				metaNew.NameFore = s
			}
		}
	}
	if metaMap.NameInitials != "" {
		if v, ok := dataIf[metaMap.NameInitials]; ok {
			if s, ok := v.(string); ok {
				metaNew.NameInitials = s
			}
		}
	}
	if metaMap.NameMiddle != "" {
		if v, ok := dataIf[metaMap.NameMiddle]; ok {
			if s, ok := v.(string); ok {
				metaNew.NameMiddle = s
			}
		}
	}
	if metaMap.NameSur != "" {
		if v, ok := dataIf[metaMap.NameSur]; ok {
			if s, ok := v.(string); ok {
				metaNew.NameSur = s
			}
		}
	}
	if metaMap.Notes != "" {
		if v, ok := dataIf[metaMap.Notes]; ok {
			if s, ok := v.(string); ok {
				metaNew.Notes = s
			}
		}
	}
	if metaMap.Organization != "" {
		if v, ok := dataIf[metaMap.Organization]; ok {
			if s, ok := v.(string); ok {
				metaNew.Organization = s
			}
		}
	}
	if metaMap.PhoneFax != "" {
		if v, ok := dataIf[metaMap.PhoneFax]; ok {
			if s, ok := v.(string); ok {
				metaNew.PhoneFax = s
			}
		}
	}
	if metaMap.PhoneLandline != "" {
		if v, ok := dataIf[metaMap.PhoneLandline]; ok {
			if s, ok := v.(string); ok {
				metaNew.PhoneLandline = s
			}
		}
	}
	if metaMap.PhoneMobile != "" {
		if v, ok := dataIf[metaMap.PhoneMobile]; ok {
			if s, ok := v.(string); ok {
				metaNew.PhoneMobile = s
			}
		}
	}
	if metaMap.Text1 != "" {
		if v, ok := dataIf[metaMap.Text1]; ok {
			if s, ok := v.(string); ok {
				metaNew.Text1 = s
			}
		}
	}
	if metaMap.Text2 != "" {
		if v, ok := dataIf[metaMap.Text2]; ok {
			if s, ok := v.(string); ok {
				metaNew.Text2 = s
			}
		}
	}
	if metaMap.Text3 != "" {
		if v, ok := dataIf[metaMap.Text3]; ok {
			if s, ok := v.(string); ok {
				metaNew.Text3 = s
			}
		}
	}
	if metaMap.Text4 != "" {
		if v, ok := dataIf[metaMap.Text4]; ok {
			if s, ok := v.(string); ok {
				metaNew.Text4 = s
			}
		}
	}
	if metaMap.Text5 != "" {
		if v, ok := dataIf[metaMap.Text5]; ok {
			if s, ok := v.(string); ok {
				metaNew.Text5 = s
			}
		}
	}
	if metaMap.Text6 != "" {
		if v, ok := dataIf[metaMap.Text6]; ok {
			if s, ok := v.(string); ok {
				metaNew.Text6 = s
			}
		}
	}
	if metaMap.Text7 != "" {
		if v, ok := dataIf[metaMap.Text7]; ok {
			if s, ok := v.(string); ok {
				metaNew.Text7 = s
			}
		}
	}
	if metaMap.Text8 != "" {
		if v, ok := dataIf[metaMap.Text8]; ok {
			if s, ok := v.(string); ok {
				metaNew.Text8 = s
			}
		}
	}
	if metaMap.Text9 != "" {
		if v, ok := dataIf[metaMap.Text9]; ok {
			if s, ok := v.(string); ok {
				metaNew.Text9 = s
			}
		}
	}
	if metaMap.Text10 != "" {
		if v, ok := dataIf[metaMap.Text10]; ok {
			if s, ok := v.(string); ok {
				metaNew.Text10 = s
			}
		}
	}
	return metaNew
}
