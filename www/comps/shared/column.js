import MyStore from '../../stores/store.js';

import { getAttributeIcon, isAttributeBoolean, isAttributeFiles, isAttributeString } from './attribute.js';
import { getCaption, getCaptionForLang } from './language.js';
import { getQueryFiltersProcessed } from './query.js';


const pgFncReturnsFloat = ['real', 'double', 'double precision', 'float', 'float4', 'float8'];
const pgFncReturnsInt = ['smallint', 'integer', 'bigint', 'int', 'int2', 'int4', 'int8'];

export function getColumnsProcessed(columns, columnIdsByUser, joinsIndexMap, globalSearch, globalSearchDict, dataFieldIdMap,
	fieldIdsChanged, fieldIdsInvalid, fieldValues, recordMayCreate, recordMayDelete, recordMayUpdate, variableIdMapLocal) {

	columns = JSON.parse(JSON.stringify(columns));

	const batchMapCaptions = {};
	const out = [];
	for (const c of columns) {
		// apply captions of first batch column to other batch columns (to display if first batch column is hidden)
		if (c.batch !== null) {
			if (batchMapCaptions[c.batch] === undefined)
				batchMapCaptions[c.batch] = c.captions;
			else
				c.captions = batchMapCaptions[c.batch];
		}

		// skip if columns are defined by user and its not included
		if (columnIdsByUser.length !== 0 && !columnIdsByUser.includes(c.id))
			continue;

		// not defined by user, apply defaults
		if (columnIdsByUser.length === 0 && (c.hidden || (!c.onMobile && MyStore.getters.isMobile)))
			continue;

		// optimize style options access
		c.flags = {
			alignEnd: c.styles.includes('alignEnd'),
			alignMid: c.styles.includes('alignMid'),
			bold: c.styles.includes('bold'),
			boolAtrIcon: c.styles.includes('boolAtrIcon'),
			clipboard: c.styles.includes('clipboard'),
			italic: c.styles.includes('italic'),
			monospace: c.styles.includes('monospace'),
			noShrink: c.styles.includes('noShrink'),
			noThousandsSep: c.styles.includes('noThousandsSep'),
			previewLarge: c.styles.includes('previewLarge'),
			relHide: c.styles.includes('relHide'),
			vertical: c.styles.includes('vertical'),
			wrap: c.styles.includes('wrap')
		};

		// column actions
		c.iconIdAction = c.action !== null ? c.action.iconId : null;

		// value presentation overwrites for PG functions based on return type
		c.value = {
			content: null,
			length: 0,
			lengthFract: 0
		};
		if (c.content === 'fnc_pg') {
			const f = MyStore.getters['schema/pgFunctionIdMap'][c.pgFunctionId];
			if (f !== undefined) {
				const fReturns = f.codeReturns.toLowerCase();

				if (pgFncReturnsInt.includes(fReturns)) {
					c.value.content = 'integer';
				}
				else if (pgFncReturnsFloat.includes(fReturns)) {
					c.value.content = 'numeric';
				}
				else {
					const match = fReturns.match(/^(numeric|decimal)\((\d+)(?:,(\d+))?\)$/);
					if (match) {
						c.value.content = 'numeric';
						c.value.length = Number(match[2]);
						if (match[3] !== undefined)
							c.value.lengthFract = Number(match[3]);
					}
				}
			}
		}

		// resolve sub query filters
		if (c.content === 'query') {
			c.query.filters = getQueryFiltersProcessed(c.query.filters, joinsIndexMap, globalSearch,
				globalSearchDict, dataFieldIdMap, fieldIdsChanged, fieldIdsInvalid, fieldValues,
				recordMayCreate, recordMayDelete, recordMayUpdate, {}, variableIdMapLocal);
		}
		out.push(c);
	}
	return out;
};

export function getColumnBatches(moduleId, columns, columnIndexesIgnore, orders, sortByIndex, showCaptions) {
	const batches = [];

	const addColumn = (column, index) => {
		// first non-encrypted/non-file attribute in batch can be sorted by
		const isAtr = column.content === 'attribute';
		const atr = isAtr ? MyStore.getters['schema/attributeIdMap'][column.attributeId] : null;
		const isColor = isAtr ? atr.contentUse === 'color' : false;
		const isSort = isAtr ? !atr.encrypted && !isAttributeFiles(atr.content) : true;

		if (column.batch !== null) {
			// assign column to existing batch if available
			for (let i = 0, j = batches.length; i < j; i++) {
				if (batches[i].batch !== column.batch)
					continue;

				// add its own column index + sort setting + width to batch
				batches[i].columnIndexes.push(index);

				if (isSort) batches[i].columnIndexesSortBy.push(index);
				if (isColor) batches[i].columnIndexColor = index;

				if (!batches[i].vertical)
					batches[i].basis += column.basis;

				if (batches[i].vertical && column.basis > batches[i].basis)
					batches[i].basis = column.basis;

				return;
			}
		}

		// create new column batch with itself as first column
		batches.push({
			basis: column.basis,
			batch: column.batch,
			batchOrderIndex: batches.length,
			caption: showCaptions && moduleId !== null ? getColumnTitle(column, moduleId) : null,
			columnIndexes: [index],
			columnIndexesSortBy: isSort ? [index] : [],
			columnIndexColor: !isColor ? -1 : index,
			key: column.id,          // key is used to redo column batch components on change
			orderIndexesSmallest: 0, // smallest order index used to sort this column batch by
			orderIndexesUsed: [],    // which order indexes were used to sort this column batch by, empty if batch was not sorted by
			orderPosition: 0,        // position of this column batch sort compared to other column batches (smallest sorted by first)
			style: '',
			vertical: column.flags?.vertical !== undefined ? column.flags.vertical : false
		});
	};

	for (let i = 0, j = columns.length; i < j; i++) {
		if (!columnIndexesIgnore.includes(i))
			addColumn(columns[i], i);
	}

	// process finished batches
	for (let i = 0, j = batches.length; i < j; i++) {
		if (batches[i].basis !== 0)
			batches[i].style = `width:${batches[i].basis}px`;

		batches[i].orderIndexesUsed = getOrderIndexesFromColumnBatch(batches[i], columns, orders);
		batches[i].orderIndexesSmallest = batches[i].orderIndexesUsed.length !== 0 ? Math.min(...batches[i].orderIndexesUsed) : 999;
	}

	// calculate which batch is sorted by in order (to show sort order indicators)
	const batchesSortedBySmallestOrderIndex =
		[...batches].sort((a, b) => a.orderIndexesSmallest > b.orderIndexesSmallest ? 1 : -1);

	for (let i = 0, j = batchesSortedBySmallestOrderIndex.length; i < j; i++) {
		batches[batchesSortedBySmallestOrderIndex[i].batchOrderIndex].orderPosition = i;
	}

	// apply sort order
	if (sortByIndex.length !== 0)
		batches.sort((a, b) => sortByIndex.indexOf(a.batchOrderIndex) - sortByIndex.indexOf(b.batchOrderIndex));

	// return all batches that have at least 1 column
	return batches.filter(v => v.columnIndexes.length !== 0);
};

export function getColumnIcon(column) {
	switch (column.content) {
		case 'attribute':
			{
				const atr = MyStore.getters['schema/attributeIdMap'][column.attributeId];
				return `${getAttributeIcon(atr.content, atr.contentUse, false, false)}`;
			}
		case 'query': return 'database.png';
		case 'fnc_pg': return 'codeDatabase.png';
		case 'fnc_scalar': return 'code.png';
	}
	return 'code.png';
};

export function getColumnIsFilterable(c) {
	if (c.content === 'query' || (c.aggregator !== null && c.aggregator !== 'record'))
		return false;

	if (c.content === 'attribute') {
		const atr = MyStore.getters['schema/attributeIdMap'][c.attributeId];
		if (isAttributeFiles(atr.content) || atr.encrypted || atr.contentUse === 'color')
			return false;
	}
	return true;
};

export function getColumnTitle(c, moduleId, languageForce) {
	const captionColumn = languageForce !== undefined
		? getCaptionForLang('columnTitle', languageForce, c.id, c.captions)
		: getCaption('columnTitle', moduleId, c.id, c.captions);

	return captionColumn !== '' ? captionColumn : getColumnTitleFallback(c, moduleId, languageForce);
};

export function getColumnTitleFallback(c, moduleId, languageForce) {
	const getAttributeTitle = atrId => {
		if (atrId === null)
			return '';

		const atr = MyStore.getters['schema/attributeIdMap'][atrId];
		return languageForce !== undefined
			? getCaptionForLang('attributeTitle', languageForce, atr.id, atr.captions, atr.name)
			: getCaption('attributeTitle', moduleId, atr.id, atr.captions, atr.name);
	};
	const getAttributeTitlesFromArguments = args => {
		const parts = [];
		for (const arg of args) {
			if (arg.attributeId !== null)
				parts.push(getAttributeTitle(arg.attributeId));
		}
		return parts;
	};

	if (c.content === 'attribute' || (c.content === 'query' && c.attributeId !== null)) {
		return getAttributeTitle(c.attributeId);
	}
	if (c.content === 'fnc_scalar') {
		switch (c.scalar) {
			// COALESCE shows title only of first argument, everything else is a fallback
			case 'COALESCE': return c.arguments.length < 1 ? '' : getAttributeTitle(c.arguments[0].attributeId);
			case 'CONCAT': return getAttributeTitlesFromArguments(c.arguments).join('+');
			default: return getAttributeTitlesFromArguments(c.arguments).join(',');
		}
	}
	if (c.content === 'fnc_pg') {
		return getAttributeTitlesFromArguments(c.arguments).join(',');
	}
	return '';
};

export function getFirstColumnUsableAsAggregator(batch, columns) {
	for (const ind of batch.columnIndexes) {
		const c = columns[ind];

		// only columns that are not already aggregated are supported
		// column content must be: attribute, PG function
		if (c.aggregator !== null && c.content !== 'attribute' && c.content !== 'fnc_pg')
			continue;

		if (c.content === 'fnc_pg' && (c.value.content === 'integer' || c.value.content === 'numeric')) {
			return c;
		}
		if (c.content === 'attribute') {
			const a = MyStore.getters['schema/attributeIdMap'][c.attributeId];

			// anything that can be counted can serve as aggregation
			if (!a.encrypted
				&& a.contentUse !== 'color'
				&& a.contentUse !== 'drawing'
				&& !a.contentUse.includes('barcode')
				&& !isAttributeFiles(a.content)
				&& !isAttributeBoolean(a.content)
				&& !isAttributeString(a.content)
			) return c;
		}
	}
	return null;
};

export function getOrderIndexesFromColumnBatch(columnBatch, columns, orders) {
	if (columnBatch.columnIndexesSortBy.length === 0)
		return [];

	const orderIndexesUsed = [];
	for (const columnIndexSort of columnBatch.columnIndexesSortBy) {
		const col = columns[columnIndexSort];

		for (let i = 0, j = orders.length; i < j; i++) {
			const order = orders[i];

			if ((col.content === 'attribute' && order.attributeId === col.attributeId && order.index === col.index) ||
				(col.content !== 'attribute' && order.expressionPos === columnIndexSort)
			) {
				orderIndexesUsed.push(i);
			}
		}
	}
	return orderIndexesUsed;
};
