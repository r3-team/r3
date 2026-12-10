package login_meta

import (
	"context"
	"fmt"
	"r3/types"

	"github.com/jackc/pgx/v5"
)

func GetIsNotUnique_tx(ctx context.Context, tx pgx.Tx, loginId int64, content string, value string) (bool, error) {
	var query string
	switch content {
	case "email":
		query = `SELECT EXISTS(
			SELECT login_id
			FROM instance.login_meta
			WHERE login_id <> $1
			AND   email    =  $2
		)`
	case "name":
		query = `SELECT EXISTS(
			SELECT id
			FROM instance.login
			WHERE id   <> $1
			AND   name =  $2
		)`
	default:
		return false, fmt.Errorf("login unique check is not valid for content '%s'", content)
	}

	exists := false
	err := tx.QueryRow(ctx, query, loginId, value).Scan(&exists)
	return exists, err
}

func Get_tx(ctx context.Context, tx pgx.Tx, id int64) (types.LoginMeta, error) {
	var m types.LoginMeta

	if err := tx.QueryRow(ctx, `
		SELECT department, division, email, employee_number, employee_position, employee_title,
			gender, location, name_display, name_fore, name_initials, name_middle, name_sur,
			notes, organization, phone_fax, phone_landline, phone_mobile,
			text1, text2, text3, text4, text5, text6, text7, text8, text9, text10
		FROM instance.login_meta
		WHERE login_id = $1
	`, id).Scan(&m.Department, &m.Division, &m.Email, &m.EmployeeNumber, &m.EmployeePosition, &m.EmployeeTitle,
		&m.Gender, &m.Location, &m.NameDisplay, &m.NameFore, &m.NameInitials, &m.NameMiddle, &m.NameSur,
		&m.Notes, &m.Organization, &m.PhoneFax, &m.PhoneLandline, &m.PhoneMobile,
		&m.Text1, &m.Text2, &m.Text3, &m.Text4, &m.Text5, &m.Text6, &m.Text7,
		&m.Text8, &m.Text9, &m.Text10); err != nil && err != pgx.ErrNoRows {

		// empty result is valid
		return m, err
	}
	return m, nil
}

func GetDetailsMany_tx(ctx context.Context, tx pgx.Tx, ids []int64) (map[int64]types.LoginWithMeta, error) {

	rows, err := tx.Query(ctx, `
		SELECT l.id, l.name, m.email, m.department, m.location, m.name_display, m.name_fore,
			m.name_sur, m.notes, m.organization, m.phone_fax, m.phone_landline, m.phone_mobile
		FROM      instance.login      AS l
		LEFT JOIN instance.login_meta AS m ON m.login_id = l.id
		WHERE l.id = ANY($1)
	`, ids)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	m := make(map[int64]types.LoginWithMeta)
	for rows.Next() {
		var l types.LoginWithMeta
		if err := rows.Scan(&l.Id, &l.Name, &l.Meta.Email, &l.Meta.Department, &l.Meta.Location,
			&l.Meta.NameDisplay, &l.Meta.NameFore, &l.Meta.NameSur, &l.Meta.Notes, &l.Meta.Organization,
			&l.Meta.PhoneFax, &l.Meta.PhoneLandline, &l.Meta.PhoneMobile); err != nil {

			return nil, err
		}
		m[l.Id] = l
	}
	if len(ids) != len(m) {
		return nil, fmt.Errorf("failed fetching login details, %d records requested, %d returned", len(ids), len(m))
	}
	return m, nil
}

func Set_tx(ctx context.Context, tx pgx.Tx, id int64, m types.LoginMeta) error {
	_, err := tx.Exec(ctx, `
		INSERT INTO instance.login_meta (
			login_id, department, division, email, employee_number, employee_position, employee_title,
			gender, location, name_display, name_fore, name_initials, name_middle, name_sur,
			notes, organization, phone_fax, phone_landline, phone_mobile,
			text1, text2, text3, text4, text5, text6, text7, text8, text9, text10)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,
			$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29)
		ON CONFLICT (login_id) DO UPDATE
		SET department = $2, division = $3, email = $4, employee_number = $5, employee_position = $6, employee_title = $7,
			gender = $8, location = $9, name_display = $10, name_fore = $11, name_initials = $12, name_middle = $13, name_sur = $14,
			notes = $15, organization = $16, phone_fax = $17, phone_landline = $18, phone_mobile = $19,
			text1 = $20, text2 = $21, text3 = $22, text4 = $23, text5 = $24, text6 = $25, text7 = $26, text8 = $27, text9 = $28, text10 = $29
	`, id, m.Department, m.Division, m.Email, m.EmployeeNumber, m.EmployeePosition, m.EmployeeTitle,
		m.Gender, m.Location, m.NameDisplay, m.NameFore, m.NameInitials, m.NameMiddle, m.NameSur,
		m.Notes, m.Organization, m.PhoneFax, m.PhoneLandline, m.PhoneMobile,
		m.Text1, m.Text2, m.Text3, m.Text4, m.Text5, m.Text6, m.Text7, m.Text8, m.Text9, m.Text10)

	return err
}
