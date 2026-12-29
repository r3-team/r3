package data

import (
	"context"
	"errors"
	"fmt"
	"r3/cache"
	"r3/data/data_enc"
	"r3/data/data_sql"
	"r3/handler"
	"r3/schema"
	"r3/types"
	"r3/types/constants"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"github.com/gofrs/uuid/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
)

const (
	exprRegconfigSimple   = "'simple'::REGCONFIG"
	sqlAliasTotalRowCount = "_cnt"
)

var (
	regexRelId = regexp.MustCompile(`^\_r(\d+)id`) // finds: _r3id
)

// get data
// updates SQL query pointer value (for error logging), returns data rows + total count
func Get_tx(ctx context.Context, tx pgx.Tx, data types.DataGet, loginId int64, query *string) ([]types.DataGetResult, int64, error) {

	var err error
	indexRelationIds := make(map[int]uuid.UUID) // map of accessed relation IDs, key: relation index
	isDoingRowCount := data.Limit != 0
	relationIndexesEnc := make([]int, 0) // indexes of relations from encrypted attributes within expressions
	queryArgs := make([]any, 0)          // SQL arguments for data query

	// prepare SQL query for data GET request
	*query, err = prepareQuery(data, indexRelationIds, &queryArgs, loginId, isDoingRowCount, 0)
	if err != nil {
		return nil, 0, err
	}

	// execute SQL query
	rows, err := tx.Query(ctx, *query, queryArgs...)
	if err != nil {
		return nil, 0, err
	}

	rowColumns := rows.FieldDescriptions()
	results := make([]types.DataGetResult, 0)
	var resultCountTotal int64

	for rows.Next() {
		valuesAll, err := rows.Values()
		if err != nil {
			return nil, 0, err
		}

		if isDoingRowCount && len(results) == 0 && len(valuesAll) > 0 && rowColumns[len(rowColumns)-1].Name == sqlAliasTotalRowCount {
			// get total count from last row value
			var valid bool
			resultCountTotal, valid = valuesAll[len(valuesAll)-1].(int64)
			if !valid {
				return nil, 0, fmt.Errorf("row count is invalid data type")
			}
		}

		indexRecordIds := make(map[int]any)        // ID for each relation tuple by index
		indexRecordEncKeys := make(map[int]string) // encrypted key for each relation tuple by index
		values := make([]any, 0)                   // final values for selected attributes

		// collect values for expressions
		for i := 0; i < len(data.Expressions); i++ {
			values = append(values, valuesAll[i])
		}

		// collect relation tuple IDs
		// relation ID columns start after expressions
		for i, j := len(data.Expressions), len(rowColumns); i < j; i++ {

			matches := regexRelId.FindStringSubmatch(string(rowColumns[i].Name))
			if len(matches) == 2 {
				relIndex, err := strconv.Atoi(matches[1])
				if err != nil {
					return nil, 0, err
				}
				indexRecordIds[relIndex] = valuesAll[i]
			}
		}

		results = append(results, types.DataGetResult{
			IndexRecordIds:     indexRecordIds,
			IndexRecordEncKeys: indexRecordEncKeys,
			IndexesPermNoDel:   make([]int, 0),
			IndexesPermNoSet:   make([]int, 0),
			Values:             values,
		})
	}
	if err := rows.Err(); err != nil {
		return nil, 0, err
	}
	rows.Close()

	if !isDoingRowCount {
		resultCountTotal = int64(len(results))
	}

	// resolve relation policy access permissions for retrieved result records
	// DEL/SET actions only; records not allowed to GET are not retrieved as results
	// purely to inform requestor as DEL/SET are checked again when executed
	if data.GetPerm && len(results) != 0 {

		indexMapDelBlacklist := make(map[int][]int64)  // record IDs not do delete
		indexMapDelWhitelist := make(map[int][]int64)  // record IDs to delete
		indexMapDelWhitelistUsed := make(map[int]bool) // whether whitelist was used
		indexMapSetBlacklist := make(map[int][]int64)  // record IDs not do update
		indexMapSetWhitelist := make(map[int][]int64)  // record IDs to update
		indexMapSetWhitelistUsed := make(map[int]bool) // whether whitelist was used

		var getPolicyLists = func(relationId uuid.UUID, index int) error {

			indexMapDelBlacklist[index],
				indexMapDelWhitelist[index],
				indexMapDelWhitelistUsed[index],
				err = getPolicyValues_tx(ctx, tx, loginId, relationId, "delete")

			if err != nil {
				return err
			}

			indexMapSetBlacklist[index],
				indexMapSetWhitelist[index],
				indexMapSetWhitelistUsed[index],
				err = getPolicyValues_tx(ctx, tx, loginId, relationId, "update")

			if err != nil {
				return err
			}
			return nil
		}

		// get record ID black-/whitelists for all relations (base & joined)
		if err := getPolicyLists(data.RelationId, 0); err != nil {
			return nil, 0, err
		}

		for _, j := range data.Joins {

			atr, err := cache.GetAttributeById(j.AttributeId)
			if err != nil {
				return nil, 0, err
			}

			// join attribute is from other relation, use relationship partner
			relId := atr.RelationId
			if atr.RelationId == indexRelationIds[j.IndexFrom] {
				relId = atr.RelationshipId.Bytes
			}

			if err := getPolicyLists(relId, j.Index); err != nil {
				return nil, 0, err
			}
		}

		for i, res := range results {
			for index, recordIdIf := range res.IndexRecordIds {
				if recordIdIf == nil {
					continue
				}

				var recordId int64
				switch v := recordIdIf.(type) {
				case int32:
					recordId = int64(v)
				case int64:
					recordId = v
				default:
					return nil, 0, fmt.Errorf("record ID has invalid type")
				}

				if recordId == 0 {
					continue
				}

				// deny DEL if record ID is in blacklist or not in whitelist (if used)
				if slices.Contains(indexMapDelBlacklist[index], recordId) ||
					(indexMapDelWhitelistUsed[index] && !slices.Contains(indexMapDelWhitelist[index], recordId)) {

					results[i].IndexesPermNoDel = append(results[i].IndexesPermNoDel, index)
				}

				// deny SET if record ID is in blacklist or not in whitelist (if used)
				if slices.Contains(indexMapSetBlacklist[index], recordId) ||
					(indexMapSetWhitelistUsed[index] && !slices.Contains(indexMapSetWhitelist[index], recordId)) {

					results[i].IndexesPermNoSet = append(results[i].IndexesPermNoSet, index)
				}
			}
		}
	}

	// check for encrypted attributes in expressions
	for _, expr := range data.Expressions {

		// ignore non-attribute and sub query expressions
		if !expr.AttributeId.Valid || expr.Query.RelationId != uuid.Nil {
			continue
		}

		isEncrypted, err := cache.GetAttributeIsEncryptedById(expr.AttributeId.Bytes)
		if err != nil {
			return nil, 0, err
		}
		if !isEncrypted || slices.Contains(relationIndexesEnc, expr.Index) {
			continue
		}
		relationIndexesEnc = append(relationIndexesEnc, expr.Index)
	}

	// get data keys for encrypted relation records
	for _, relIndex := range relationIndexesEnc {
		recordIds := make([]int64, 0)

		// collect all non-null record IDs for given relation index
		for _, result := range results {
			if result.IndexRecordIds[relIndex] != nil {

				switch v := result.IndexRecordIds[relIndex].(type) {
				case int32:
					recordIds = append(recordIds, int64(v))
				case int64:
					recordIds = append(recordIds, v)
				default:
					return nil, 0, handler.CreateErrCode(handler.ErrContextSec, handler.ErrCodeSecDataKeysNotAvailable)
				}
			}
		}

		encKeys, err := data_enc.GetKeys_tx(ctx, tx, indexRelationIds[relIndex], recordIds, loginId)
		if err != nil {
			return nil, 0, err
		}

		if len(encKeys) != len(recordIds) {
			return nil, 0, handler.CreateErrCode(handler.ErrContextSec, handler.ErrCodeSecDataKeysNotAvailable)
		}

		// assign record keys in order
		keyIndex := 0
		for i, result := range results {
			if result.IndexRecordIds[relIndex] != nil {
				results[i].IndexRecordEncKeys[relIndex] = encKeys[keyIndex]
				keyIndex++
			}
		}
	}
	return results, resultCountTotal, nil
}

// returns SQL query from data GET request (sub query if nesting level != 0)
func prepareQuery(data types.DataGet, indexRelationIds map[int]uuid.UUID, queryArgs *[]any, loginId int64, addRowCount bool, nestingLevel int) (string, error) {

	// check for access permissions, unless it´s a system task (login ID = -1)
	if loginId != -1 {
		attributeIdsReadAccess := make([]uuid.UUID, 0)
		for _, expr := range data.Expressions {
			if expr.AttributeId.Valid {
				attributeIdsReadAccess = append(attributeIdsReadAccess, expr.AttributeId.Bytes)
			}
		}
		if !AuthorizedAttributes(loginId, attributeIdsReadAccess, constants.AccessRead) {
			return "", errors.New(handler.ErrUnauthorized)
		}
	}

	var (
		inJoin     []string // relation joins
		inSelect   []string // select expressions
		inWhere    []string // filters
		isSubQuery = nestingLevel != 0

		aggregationUsedAny        = false
		groupByItems              = make([]string, 0)
		relationIndexesHasGroupBy = make([]int, 0) // relation indexes for which a group by clause exists
		relationIndexesRecordAggr = make([]int, 0) // relation indexes for which a record aggregation is used
	)

	// check source relation and module
	rel, err := cache.GetRelationById(data.RelationId)
	if err != nil {
		return "", err
	}
	modName, err := cache.GetModuleDbName(rel.ModuleId)
	if err != nil {
		return "", err
	}

	// add relations as joins via relationship attributes
	indexRelationIds[data.IndexSource] = data.RelationId
	for _, join := range data.Joins {
		if join.IndexFrom == -1 { // source relation need not be joined
			continue
		}

		line, err := getQueryJoin(indexRelationIds, join, getFiltersByIndex(data.Filters, join.Index), queryArgs, loginId, nestingLevel)
		if err != nil {
			return "", err
		}
		inJoin = append(inJoin, line)
	}

	// add filters from data GET query
	// before expressions because these are excluded from 'total count' query and can contain sub query filters
	// SQL arguments are numbered ($1, $2, ...) with no way to skip any (? placeholder is not allowed);
	//  excluded sub queries arguments from expressions causes missing argument numbers
	for _, filter := range getFiltersByIndex(data.Filters, 0) {
		line, err := getQueryWhere(filter, queryArgs, loginId, nestingLevel)
		if err != nil {
			return "", err
		}
		inWhere = append(inWhere, line)
	}

	// add filter for base relation policy if applicable
	if loginId != -1 {
		policyFilter, err := getPolicyFilter(loginId, "select", data_sql.GetRelationCode(data.IndexSource, nestingLevel), rel.Policies)
		if err != nil {
			return "", err
		}
		if policyFilter != "" {
			inWhere = append(inWhere, policyFilter)
		}
	}

	// add filters to query, replacing first AND with WHERE
	queryWhere := strings.Replace(strings.Join(inWhere, ""), "AND", "WHERE", 1)

	// add expressions
	for pos, expr := range data.Expressions {

		// handle group by
		if expr.GroupBy {
			groupByItems = append(groupByItems, data_sql.GetExpressionAlias(pos))

			if !slices.Contains(relationIndexesHasGroupBy, expr.Index) {
				relationIndexesHasGroupBy = append(relationIndexesHasGroupBy, expr.Index)
			}
		}

		// NULL expression
		if expr.ReturnNull {
			inSelect = append(inSelect, data_sql.GetExpression(expr, "null", data_sql.GetExpressionAlias(pos)))
			continue
		}

		// scalar function expression
		if expr.Scalar.Valid {
			if !slices.Contains(constants.DbScalarValid, expr.Scalar.String) {
				return "", fmt.Errorf("unknown scalar function '%s'", expr.Scalar.String)
			}
			code, err := getArgumentCodes(expr.Scalar, expr.Arguments, queryArgs, nestingLevel)
			if err != nil {
				return "", err
			}
			inSelect = append(inSelect, data_sql.GetExpression(expr, fmt.Sprintf(`%s(%s)`, expr.Scalar.String, code), data_sql.GetExpressionAlias(pos)))
			continue
		}

		// PG function expression
		if expr.PgFunctionId.Valid {
			code, err := getArgumentCodes(expr.Scalar, expr.Arguments, queryArgs, nestingLevel)
			if err != nil {
				return "", err
			}
			fncModName, fncName, err := cache.GetPgFunctionDbNames(expr.PgFunctionId.Bytes, false)
			if err != nil {
				return "", err
			}
			inSelect = append(inSelect, data_sql.GetExpression(expr, fmt.Sprintf(`"%s"."%s"(%s)`,
				fncModName, fncName, code), data_sql.GetExpressionAlias(pos)))

			continue
		}

		// sub query expression
		if expr.Query.RelationId != uuid.Nil {
			indexRelationIdsSub := make(map[int]uuid.UUID)

			subQuery, err := prepareQuery(expr.Query, indexRelationIdsSub, queryArgs, loginId, false, nestingLevel+1)
			if err != nil {
				return "", err
			}

			inSelect = append(inSelect, data_sql.GetExpression(expr, subQuery, data_sql.GetExpressionAlias(pos)))
			continue
		}

		// attribute expression
		if expr.AttributeId.Valid {
			line, err := getQuerySelect(pos, expr, nestingLevel)
			if err != nil {
				return "", err
			}
			inSelect = append(inSelect, line)

			if expr.Aggregator.Valid {
				aggregationUsedAny = true

				if expr.Aggregator.String == "record" && !slices.Contains(relationIndexesRecordAggr, expr.Index) {
					relationIndexesRecordAggr = append(relationIndexesRecordAggr, expr.Index)
				}
			}
		}
	}

	// add expressions to retrieve relation tuple IDs after data GET expressions
	// add group by tupel ID if record aggregation is used on the relation
	if data.GetIds && !isSubQuery {
		for relationIndex := range indexRelationIds {

			// any grouping on a relation blocks record retrieval
			// any aggregation blocks record retrieval unless record aggregation is used
			aggregationByRecord := slices.Contains(relationIndexesRecordAggr, relationIndex)
			if slices.Contains(relationIndexesHasGroupBy, relationIndex) || (aggregationUsedAny && !aggregationByRecord) {
				continue
			}

			inSelect = append(inSelect, fmt.Sprintf(`"%s"."%s" AS %s`,
				data_sql.GetRelationCode(relationIndex, nestingLevel),
				schema.PkName,
				data_sql.GetTupleIdCode(relationIndex, nestingLevel)))

			if aggregationByRecord {
				// 'record' aggregator is an old option from before we had sub queries
				// it exists to allow record tupels to still be retrievable, even if aggregation is used (by grouping by record ID automatically)
				//  example: get company names (record aggr.) + count of employees per organization (count aggr.)
				//  a regular group by does not necessarily work here as the company name might not be unique (multiple companies with same name)
				groupByItems = append(groupByItems, data_sql.GetTupleIdCode(relationIndex, nestingLevel))
			}
		}
	}

	// add expression for total row count
	if addRowCount {
		inSelect = append(inSelect, fmt.Sprintf("COUNT(*) OVER() AS %s", sqlAliasTotalRowCount))
	}

	// build GROUP BY line
	queryGroup := ""
	if len(groupByItems) != 0 {
		queryGroup = fmt.Sprintf("\nGROUP BY %s", strings.Join(groupByItems, ", "))
	}

	// build ORDER BY
	queryOrder, err := getQueryLineOrderBy(data, nestingLevel)
	if err != nil {
		return "", err
	}

	// build LIMIT/OFFSET
	queryLimit, queryOffset := "", ""
	if data.Limit != 0 {
		queryLimit = fmt.Sprintf("\nLIMIT %d", data.Limit)
	}
	if data.Offset != 0 {
		queryOffset = fmt.Sprintf("\nOFFSET %d", data.Offset)
	}

	// define relation code for source relation
	// source relation might have index != 0 (for GET from joined relation)
	relCode := data_sql.GetRelationCode(data.IndexSource, nestingLevel)

	// build final data retrieval SQL query
	query := fmt.Sprintf(
		`SELECT %s`+"\n"+
			`FROM "%s"."%s" AS "%s" %s%s%s%s%s%s`,
		strings.Join(inSelect, `, `), // SELECT
		modName, rel.Name, relCode,   // FROM
		strings.Join(inJoin, ""), // JOINS
		queryWhere,               // WHERE
		queryGroup,               // GROUP BY
		queryOrder,               // ORDER BY
		queryLimit,               // LIMIT
		queryOffset)              // OFFSET

	// add intendation for nested sub queries
	if isSubQuery {
		indent := strings.Repeat("\t", nestingLevel)
		query = indent + regexp.MustCompile(`\r?\n`).ReplaceAllString(query, "\n"+indent)
	}
	return query, nil
}

// add SELECT for attribute in given relation index
// if attribute is from another relation than given index (relationship), attribute value = tuple IDs in relation with given index via given attribute
// 'outside in' is important in cases of self reference, where direction cannot be ascertained by attribute
func getQuerySelect(exprPos int, expr types.DataGetExpression, nestingLevel int) (string, error) {

	relCode := data_sql.GetRelationCode(expr.Index, nestingLevel)

	atr, err := cache.GetAttributeById(expr.AttributeId.Bytes)
	if err != nil {
		return "", err
	}
	if schema.IsContentFiles(atr.Content) {
		// attribute is files attribute
		return fmt.Sprintf(`(
			SELECT ARRAY_TO_JSON(ARRAY_AGG(ROW_TO_JSON(t)))
			FROM (
				SELECT r.file_id AS id, r.name, COALESCE(v.hash,'') AS hash,
					v.size_kb AS size, v.version, v.date_change AS changed
				FROM instance_file."%s"    AS r
				JOIN instance.file_version AS v
					ON  v.file_id = r.file_id
					AND v.version = (
					    SELECT MAX(s.version)
					    FROM instance.file_version AS s
					    WHERE s.file_id = r.file_id
					)
				WHERE r.record_id = "%s"."%s"
				AND   r.date_delete IS NULL
			) AS t)`, schema.GetFilesTableName(atr.Id), relCode, schema.PkName), nil
	}

	alias := data_sql.GetExpressionAlias(exprPos)

	if !expr.OutsideIn {
		// attribute is from index relation
		exprContent := data_sql.GetAttributeCode(relCode, atr.Name)
		if schema.IsContentGeometry(atr.Content) {
			// geometry attribute expressions are returned as GeoJSON, which is standardized as SRID 4326
			// DB might contain coordinates in varied SRIDs (to enable data processing/filtering)
			exprContent = fmt.Sprintf(`
				JSONB_BUILD_OBJECT(
					'type', 'Feature',
					'geometry', ST_AsGeoJSON(ST_Transform(%s,%d))::JSONB,
					'properties', JSONB_BUILD_OBJECT('srid', ST_SRID(%s))
				)
			`, exprContent, constants.GeoJsonSridDefault, exprContent)
		}
		return data_sql.GetExpression(expr, exprContent, alias), nil
	}

	// attribute comes via relationship from other relation (or self reference from same relation)
	shipModName, shipRelName, err := cache.GetRelationDbNames(atr.RelationId)
	if err != nil {
		return "", err
	}

	// get tuple IDs from other relation
	if !expr.AttributeIdNm.Valid {

		var selectExpr string
		if schema.IsContentRelationship11(atr.Content) {
			selectExpr = fmt.Sprintf(`"%s"`, schema.PkName)
		} else {
			selectExpr = fmt.Sprintf(`JSON_AGG("%s")`, schema.PkName)
		}

		// from other relation, collect tuple IDs in relationship with given index tuple
		return fmt.Sprintf(`(
			SELECT %s
			FROM "%s"."%s"
			WHERE "%s"."%s" = "%s"."%s"
		) AS %s`,
			selectExpr,
			shipModName, shipRelName,
			shipRelName, atr.Name, relCode, schema.PkName,
			alias), nil

	}

	shipAtrNmName, err := cache.GetAttributeDbName(expr.AttributeIdNm.Bytes)
	if err != nil {
		return "", err
	}

	// from other relation, collect tuple IDs from n:m relationship attribute
	return fmt.Sprintf(`(
		SELECT JSON_AGG("%s")
		FROM "%s"."%s"
		WHERE "%s"."%s" = "%s"."%s"
	) AS %s`,
		shipAtrNmName,
		shipModName, shipRelName,
		shipRelName, atr.Name, relCode, schema.PkName,
		alias), nil
}

func getQueryJoin(indexRelationIds map[int]uuid.UUID, join types.DataGetJoin, filters []types.DataGetFilter,
	queryArgs *[]any, loginId int64, nestingLevel int) (string, error) {

	// check join attribute
	atr, err := cache.GetAttributeById(join.AttributeId)
	if err != nil {
		return "", err
	}
	if !atr.RelationshipId.Valid {
		return "", errors.New("relationship of attribute is invalid")
	}

	// is join attribute on source relation? (direction of relationship)
	var relIdTarget uuid.UUID // relation ID that is to be joined
	var relIdSource = indexRelationIds[join.IndexFrom]
	var relCodeSource = data_sql.GetRelationCode(join.IndexFrom, nestingLevel)
	var relCodeTarget = data_sql.GetRelationCode(join.Index, nestingLevel) // relation code that is to be joined
	var relCodeFrom string                                                 // relation code of where join attribute is from
	var relCodeTo string                                                   // relation code of where join attribute is pointing to

	if atr.RelationId == relIdSource {
		// join attribute comes from source relation, other relation is defined in relationship
		relCodeFrom = relCodeSource
		relCodeTo = relCodeTarget
		relIdTarget = atr.RelationshipId.Bytes
	} else {
		// join attribute comes from other relation, other relation is the source relation for this join
		relCodeFrom = relCodeTarget
		relCodeTo = relCodeSource
		relIdTarget = atr.RelationId
	}

	indexRelationIds[join.Index] = relIdTarget

	// check other relation and corresponding module
	relTarget, err := cache.GetRelationById(relIdTarget)
	if err != nil {
		return "", err
	}
	modTargetName, err := cache.GetModuleDbName(relTarget.ModuleId)
	if err != nil {
		return "", err
	}

	// define JOIN type
	if !slices.Contains(constants.QueryJoinConnectors, join.Connector) {
		return "", errors.New("invalid join type")
	}

	// apply filter policy to JOIN if applicable
	policyFilter, err := getPolicyFilter(loginId, "select",
		data_sql.GetRelationCode(join.Index, nestingLevel), relTarget.Policies)

	if err != nil {
		return "", err
	}

	// parse join filters
	inWhere := make([]string, 0)
	for _, filter := range filters {
		line, err := getQueryWhere(filter, queryArgs, loginId, nestingLevel)
		if err != nil {
			return "", err
		}
		inWhere = append(inWhere, line)
	}

	return fmt.Sprintf("\n"+`%s JOIN "%s"."%s" AS "%s" ON "%s"."%s" = "%s"."%s" %s%s`,
		join.Connector, modTargetName, relTarget.Name, relCodeTarget,
		relCodeFrom, atr.Name,
		relCodeTo, schema.PkName,
		policyFilter, strings.Join(inWhere, "")), nil
}

// parses filters to generate query lines and arguments
func getQueryWhere(filter types.DataGetFilter, queryArgs *[]any, loginId int64, nestingLevel int) (string, error) {

	if !slices.Contains(constants.QueryFilterConnectors, filter.Connector) {
		return "", errors.New("bad filter connector")
	}
	if !slices.Contains(constants.QueryFilterOperators, filter.Operator) {
		return "", errors.New("bad filter operator")
	}

	var opFtsDictAtrId pgtype.UUID
	isOpFts := isFtsOperator(filter.Operator)
	isOpLike := isLikeOperator(filter.Operator)
	isOpNull := isNullOperator(filter.Operator)

	// if both sides are fixed values (ie. 'any'), PG cannot assume types, in this case we must cast it
	// some operators can assume type ('LIKE' assumes TEXT), others (like '=', '<>', '<') require casting
	isTypeCastNeeded := !isOpNull &&
		!filter.Side0.AttributeId.Valid && filter.Side0.Query.RelationId == uuid.Nil &&
		!filter.Side1.AttributeId.Valid && filter.Side1.Query.RelationId == uuid.Nil

	if isOpFts {
		// handle fulltext search (FTS)
		// in FTS comparisons, side0 is TSVECTOR (side0), side1 is TSQUERY
		s := filter.Side0
		if s.AttributeId.Valid {

			// we can apply a dictionary attribute (eg. regconfig) from an text index (GIN) if available
			rel, atr, err := cache.GetRelationAndAttributeByAttributeId(s.AttributeId.Bytes)
			if err != nil {
				return "", err
			}
			for _, ind := range rel.Indexes {
				if ind.Method == "GIN" && len(ind.Attributes) == 1 && ind.Attributes[0].AttributeId == atr.Id && ind.AttributeIdDict.Valid {
					opFtsDictAtrId = ind.AttributeIdDict
					break
				}
			}
		}
	}

	// define comparisons
	var getComp = func(s types.DataGetFilterSide, isSide0 bool) (string, error) {

		// sub query filter
		if s.Query.RelationId != uuid.Nil {
			indexRelationIdsSub := make(map[int]uuid.UUID)

			subQuery, err := prepareQuery(s.Query, indexRelationIdsSub, queryArgs, loginId, false, nestingLevel+1)
			if err != nil {
				return "", err
			}
			return fmt.Sprintf("(\n%s\n)", subQuery), nil
		}

		// attribute filter
		if s.AttributeId.Valid {
			atr, err := cache.GetAttributeById(s.AttributeId.Bytes)
			if err != nil {
				return "", err
			}
			atrExpr := data_sql.GetAttributeCode(data_sql.GetRelationCode(s.AttributeIndex, s.AttributeNested), atr.Name)

			if isOpFts {
				exprRegconfig := exprRegconfigSimple
				if opFtsDictAtrId.Valid {
					atrDict, err := cache.GetAttributeById(opFtsDictAtrId.Bytes)
					if err != nil {
						return "", err
					}
					expr := data_sql.GetAttributeCode(data_sql.GetRelationCode(s.AttributeIndex, s.AttributeNested), atrDict.Name)
					exprRegconfig = fmt.Sprintf("CASE WHEN %s IS NULL THEN %s ELSE %s END", expr, exprRegconfigSimple, expr)
				}
				return getFtsExpression(exprRegconfig, atrExpr, isSide0), nil
			}

			// (I)LIKE comparison needs attribute cast as TEXT (relevant for integers/floats/etc.)
			// REGCONFIG attributes must be cast as TEXT
			if isOpLike || atr.Content == constants.DbAttributeContentRegconfig {
				return fmt.Sprintf("%s::TEXT", atrExpr), nil
			}
			return atrExpr, nil
		}

		// scalar function filter
		if s.Scalar.Valid {
			if !slices.Contains(constants.DbScalarValid, s.Scalar.String) {
				return "", fmt.Errorf("unknown scalar function '%s'", s.Scalar.String)
			}
			code, err := getArgumentCodes(s.Scalar, s.Arguments, queryArgs, nestingLevel)
			if err != nil {
				return "", err
			}
			return fmt.Sprintf(`%s(%s)`, s.Scalar.String, code), nil
		}

		// PG function filter
		if s.PgFunctionId.Valid {
			code, err := getArgumentCodes(s.Scalar, s.Arguments, queryArgs, nestingLevel)
			if err != nil {
				return "", err
			}
			modName, fncName, err := cache.GetPgFunctionDbNames(s.PgFunctionId.Bytes, false)
			if err != nil {
				return "", err
			}
			fncExpr := fmt.Sprintf(`"%s"."%s"(%s)`, modName, fncName, code)

			// (I)LIKE comparison needs attribute cast as TEXT (relevant for integers/floats/etc.)
			if isOpLike {
				return fmt.Sprintf("%s::TEXT", fncExpr), nil
			}
			return fncExpr, nil
		}

		// fixed value filter
		// can be anything (text, floats, boolean, NULL values, ...)
		if isOpNull {
			// do not add user value as argument if NULL operator is used
			// to use NULL operator the data type must be known ahead of time (prepared statement)
			//  "pg: could not determine data type"
			// because user can add anything we would check the type ourselves
			//  or just check for NIL because that´s all we care about in this case
			if s.Value == nil {
				return "NULL", nil
			} else {
				return "NOT NULL", nil
			}
		}

		if isOpLike && s.Value != nil {
			// add wildcard characters before/after for (I)LIKE comparison unless input includes them
			v := fmt.Sprintf("%s", s.Value)
			if strings.Contains(v, "%") {
				s.Value = v
			} else {
				s.Value = fmt.Sprintf("%%%s%%", v)
			}
		}

		// add value to query arguments and refer to it via placeholder
		*queryArgs = append(*queryArgs, s.Value)

		if isOpFts {
			exprRegconfig := exprRegconfigSimple
			if opFtsDictAtrId.Valid && s.FtsDict.Valid && cache.GetSearchDictionaryIsValid(s.FtsDict.String) {
				exprRegconfig = fmt.Sprintf("'%s'", s.FtsDict.String)
			}
			return getFtsExpression(exprRegconfig, fmt.Sprintf("$%d", (len(*queryArgs))), isSide0), nil
		}

		if isTypeCastNeeded {
			switch s.Value.(type) {
			case bool:
				return fmt.Sprintf("$%d::BOOL", len(*queryArgs)), nil
			case float64: // float64 is the type coming from to-interface decode of JSON numbers
				// FLOAT8 is alias to double precision
				return fmt.Sprintf("$%d::FLOAT8", len(*queryArgs)), nil
			}
		}
		return fmt.Sprintf("$%d", len(*queryArgs)), nil
	}

	// build left/right comparison sides (ignore right side, if NULL operator)
	comp0, err := getComp(filter.Side0, true)
	if err != nil {
		return "", err
	}
	comp1 := ""

	if !isOpNull {
		comp1, err = getComp(filter.Side1, false)
		if err != nil {
			return "", err
		}

		// array operator, add round brackets around right side comparison
		if isArrayOperator(filter.Operator) {
			comp1 = fmt.Sprintf("(%s)", comp1)
		}
	}

	// generate WHERE line from parsed filter definition
	return fmt.Sprintf("\n%s %s%s %s %s%s",
		filter.Connector,
		getBrackets(filter.Side0.Brackets, false),
		comp0, filter.Operator, comp1,
		getBrackets(filter.Side1.Brackets, true)), nil
}

func getQueryLineOrderBy(data types.DataGet, nestingLevel int) (string, error) {

	if len(data.Orders) == 0 {
		return "", nil
	}

	orderItems := make([]string, len(data.Orders))
	var alias string

	for i, ord := range data.Orders {

		if ord.AttributeId.Valid {

			// order by attribute, check for use as an expression
			// expressions can be grouped/aggregated, in this case alias is required to order by
			expressionPosAlias := -1
			for i, expr := range data.Expressions {

				if expr.AttributeId.Bytes == ord.AttributeId.Bytes && expr.Index == int(ord.Index.Int32) {
					if expr.Aggregator.Valid || expr.GroupBy {
						expressionPosAlias = i
					}
					break
				}
			}

			if expressionPosAlias != -1 {
				alias = data_sql.GetExpressionAlias(expressionPosAlias)
			} else {
				atrName, err := cache.GetAttributeDbName(ord.AttributeId.Bytes)
				if err != nil {
					return "", err
				}
				alias = data_sql.GetAttributeCode(data_sql.GetRelationCode(int(ord.Index.Int32), nestingLevel), atrName)
			}

		} else if ord.ExpressionPos.Valid {
			// order by chosen expression (by position in array)
			alias = data_sql.GetExpressionAlias(int(ord.ExpressionPos.Int32))
		} else {
			return "", errors.New("unknown data GET order parameter")
		}

		if ord.Ascending {
			orderItems[i] = fmt.Sprintf("%s ASC", alias)
		} else {
			orderItems[i] = fmt.Sprintf("%s DESC NULLS LAST", alias)
		}
	}
	return fmt.Sprintf("\nORDER BY %s", strings.Join(orderItems, ", ")), nil
}
func getArgumentCodes(scalarUsed pgtype.Text, args []types.DataGetArg, queryArgs *[]any, nestingLevel int) (string, error) {
	parts := make([]string, 0)
	for _, arg := range args {
		if arg.AttributeId.Valid && arg.AttributeIndex.Valid {
			atrName, err := cache.GetAttributeDbName(arg.AttributeId.Bytes)
			if err != nil {
				return "", err
			}
			parts = append(parts, data_sql.GetAttributeCode(data_sql.GetRelationCode(int(arg.AttributeIndex.Int32), nestingLevel), atrName))
		} else {
			*queryArgs = append(*queryArgs, arg.Value)
			if scalarUsed.Valid && (scalarUsed.String == constants.DbScalarConcat || scalarUsed.String == constants.DbScalarCoalesce) {
				// for CONCAT, COALESCE scalars, parse direct values to TEXT
				parts = append(parts, fmt.Sprintf("$%d::TEXT", len(*queryArgs)))
			} else {
				parts = append(parts, fmt.Sprintf("$%d", len(*queryArgs)))
			}
		}
	}
	return strings.Join(parts, ", "), nil
}

// helpers
func getBrackets(count int, right bool) string {
	if count == 0 {
		return ""
	}

	bracketChar := "("
	if right {
		bracketChar = ")"
	}

	out := ""
	for ; count > 0; count-- {
		out += bracketChar
	}
	return fmt.Sprintf("%s", out)
}

func getFiltersByIndex(filters []types.DataGetFilter, index int) []types.DataGetFilter {
	out := make([]types.DataGetFilter, 0)

	for _, filter := range filters {
		if filter.Index == index {
			out = append(out, filter)
		}
	}

	// overwrite first filter connector and add brackets in first and last filter line
	//  so that query filters do not interfere with other filters
	if len(out) != 0 {
		out[0].Connector = "AND"
		out[0].Side0.Brackets++
		out[len(out)-1].Side1.Brackets++
	}
	return out
}
func getFtsExpression(exprRegconfig string, exprValue string, isSide0 bool) string {
	// when using FTS operator, we assume vectorized text to be left (side0) and query to be right (side1)
	if isSide0 {
		return fmt.Sprintf("TO_TSVECTOR(%s,%s)", exprRegconfig, exprValue)
	}

	// websearch_to_tsquery supports
	// AND logic: 'coffee tea'    results in: 'coffe' & 'tea'
	// OR  logic: 'coffee or tea' results in: 'coffe' | 'tea'
	// negation:  'coffee -tea'   results in: 'coffe' & !'tea'
	// followed:  '"coffe tea"'   results in: 'coffe' <-> 'tea'
	// https://www.postgresql.org/docs/current/textsearch-controls.html
	return fmt.Sprintf("WEBSEARCH_TO_TSQUERY(%s,%s)", exprRegconfig, exprValue)
}

// operator types
func isArrayOperator(operator string) bool {
	return slices.Contains([]string{"= ANY", "<> ALL"}, operator)
}
func isFtsOperator(operator string) bool {
	return operator == "@@"
}
func isLikeOperator(operator string) bool {
	return slices.Contains([]string{"LIKE", "ILIKE", "NOT LIKE", "NOT ILIKE"}, operator)
}
func isNullOperator(operator string) bool {
	return slices.Contains([]string{"IS NULL", "IS NOT NULL"}, operator)
}
