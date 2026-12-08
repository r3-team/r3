import { getDependentOnModules } from './builder.js';

export function getHasAnyReferences(moduleSource, entity, entityId, noDependencies) {
	const o = getReferences(moduleSource, entity, entityId, noDependencies);
	return Object.keys(o).length !== 0;
};

// goes through the given module and its dependencies
// finds all references for chosen entity
// returns object with lookup results
export function getReferences(moduleSource, entity, entityId, noDependencies) {
	const moduleIdMapLookups = {};
	const modulesCheck = noDependencies ? [moduleSource] : getDependentOnModules(moduleSource);
	for (const mod of modulesCheck) {

		const lookups = {
			anyResults: false,

			// module definitions
			moduleClientEvents: false,
			moduleFncLoginSync: false,
			moduleFncOnLogin: false,
			moduleHelpArticles: false,
			moduleIcons: false,
			moduleMenus: false,
			moduleStartForms: false,

			// main elements
			apiIds: [],
			attributeIds: [],
			collectionIds: [],
			docIds: [],
			formIds: [],
			jsFunctionIds: [],
			pgFunctionIds: [],
			pgIndexIds: [],
			pgTriggerIds: [],
			presetIds: [],
			roleIds: [],
			searchBarIds: [],
			tagIds: [],
			widgetIds: [],

			// relations matched in policies/relationships
			relationIdsPolicies: [],
			relationIdsShips: [],

			// forms if any sub elements match
			formIdsActions: [],
			formIdsFunctions: [],
			formIdsQuery: [],
			formIdsStates: [],

			// sub elements in forms
			formIdMapFieldIds: {}
		};

		switch (entity) {
			case 'article': getReferencesArticle(mod, entityId, lookups); break;
			case 'attribute': getReferencesAttribut(mod, entityId, lookups); break;
			case 'collection': getReferencesCollection(mod, entityId, lookups); break;
			case 'doc': getReferencesDoc(mod, entityId, lookups); break;
			case 'form': getReferencesForm(mod, entityId, lookups); break;
			case 'icon': getReferencesIcon(mod, entityId, lookups); break;
			case 'jsFunction': getReferencesJsFunction(mod, entityId, lookups); break;
			case 'pgFunction': getReferencesPgFunction(mod, entityId, lookups); break;
			case 'pgIndex': getReferencesPgIndex(mod, entityId, lookups); break;
			case 'preset': getReferencesPreset(mod, entityId, lookups); break;
			case 'relation': getReferencesRelation(mod, entityId, lookups); break;
			case 'role': getReferencesRole(mod, entityId, lookups); break;
			default:
				console.warn(`invalid entity for schema lookup: '${entity}'`);
				return {};
		}

		if (lookups.anyResults) {
			delete (lookups.anyResults);
			moduleIdMapLookups[mod.id] = lookups;
		}
	}
	return moduleIdMapLookups;
};

function getReferencesArticle(mod, articleId, lookups) {
	if (mod.articleIdsHelp.includes(articleId)) {
		lookups.moduleHelpArticles = true;
		lookups.anyResults = true;
	}
	for (const f of mod.forms) {
		if (f.articleIdsHelp.includes(articleId)) {
			lookups.formIds.push(f.id);
			lookups.anyResults = true;
		}
	}
};

function getReferencesAttribut(mod, atrId, lookups) {
	const isInColumns = columns => columns.some(v => v.attributeId === atrId
		|| (v.content === 'query' && isInQuery(v.query))
		|| (v.content === 'fnc_pg' && v.arguments.some(a => a.attributeId === atrId))
		|| (v.content === 'fnc_scalar' && v.arguments.some(a => a.attributeId === atrId))
	);
	const isInFilters = filters => filters.some(v =>
		v.side0.attributeId === atrId ||
		v.side1.attributeId === atrId ||
		isInQuery(v.side0.query) ||
		isInQuery(v.side1.query)
	);

	const isInQuery = query => query !== null && (
		isInFilters(query.filters) ||
		query.choices.some(v => isInFilters(v.filters)) ||
		query.joins.some(v => v.attributeId === atrId) ||
		query.orders.some(v => v.attributeId === atrId)
	);

	const lookupInFields = (formId, fields) => {
		const add = fieldId => {
			if (lookups.formIdMapFieldIds[formId] === undefined)
				lookups.formIdMapFieldIds[formId] = [];

			lookups.formIdMapFieldIds[formId].push(fieldId);
			lookups.anyResults = true;
		};

		for (const f of fields) {
			switch (f.content) {
				case 'button':
					if (f.openForm !== null && f.openForm.attributeIdApply === atrId)
						add(f.id);
					break;
				case 'calendar':
					if (f.attributeIdDate0 === atrId || f.attributeIdDate1 === atrId ||
						f.attributeIdColor === atrId || isInQuery(f.query) || isInColumns(f.columns) ||
						(f.openForm !== null && f.openForm.attributeIdApply === atrId)
					) {
						add(f.id);
					}
					break;
				case 'chart':
					if (isInQuery(f.query) || isInColumns(f.columns))
						add(f.id);
					break;
				case 'data':
					if (f.attributeId === atrId || f.attributeIdAlt === atrId) {
						add(f.id);
					} else if (f.outsideIn !== undefined && (
						f.attributeIdNm === atrId || isInQuery(f.query) || isInColumns(f.columns) ||
						(f.openForm !== null && f.openForm.attributeIdApply === atrId)
					)) {
						add(f.id);
					}
					break;
				case 'kanban':
					if (f.attributeIdSort === atrId || isInQuery(f.query) || isInColumns(f.columns) || (f.openForm !== null && f.openForm.attributeIdApply === atrId))
						add(f.id);
					break;
				case 'list':
					if (isInQuery(f.query) || isInColumns(f.columns) || (f.openForm !== null && f.openForm.attributeIdApply === atrId))
						add(f.id);
					break;
				case 'map':
					if (f.layersData.some(l => l.attributeIdData === atrId || l.attributeIdDataColor === atrId || isInQuery(l.query) ||
						(l.openForm !== null && l.openForm.attributeIdApply === atrId))
					) {
						add(f.id)
					}
					break;
				case 'variable':
					if (isInQuery(f.query) || isInColumns(f.columns))
						add(f.id);
					break;
				case 'container':
					lookupInFields(formId, f.fields);
					break;
				case 'tabs':
					for (const t of f.tabs) {
						lookupInFields(formId, t.fields);
					}
					break;
			}
		}
	};

	const isInDocColumns = columns => columns.some(v => v.attributeId === atrId
		|| (v.content === 'query' && isInQuery(v.query))
		|| (v.content === 'fnc_pg' && v.arguments.some(a => a.attributeId === atrId))
		|| (v.content === 'fnc_scalar' && v.arguments.some(a => a.attributeId === atrId))
		|| v.setsBody.some(s => s.attributeId === atrId)
		|| v.setsFooter.some(s => s.attributeId === atrId)
		|| v.setsHeader.some(s => s.attributeId === atrId)
	);

	const isInDocField = field => {
		if (field.sets.some(v => v.attributeId === atrId))
			return true;

		switch (field.content) {
			case 'data': return field.attributeId === atrId;
			case 'list': return isInDocColumns(field.columns) || isInQuery(field.query);
			case 'grid':       // fallthrough
			case 'gridFooter': // fallthrough
			case 'gridHeader': // fallthrough
			case 'flowBody':   // fallthrough
			case 'flow':
				for (const f of field.fields) {
					if (isInDocField(f))
						return true;
				}
				break;
		}
		return false;
	};

	// go through main entities
	for (const a of mod.apis) {
		if (isInQuery(a.query) || isInColumns(a.columns)) {
			lookups.apiIds.push(a.id);
			lookups.anyResults = true;
		}
	}
	for (const c of mod.collections) {
		if (isInQuery(c.query) || isInColumns(c.columns)) {
			lookups.collectionIds.push(c.id);
			lookups.anyResults = true;
		}
	}
	for (const f of mod.pgFunctions) {
		// finds attribute as placeholder (ATR_ID) as well as in function calls (instance.files_get('ATR_ID', ...))
		if (f.codeFunction.includes(atrId)) {
			lookups.pgFunctionIds.push(f.id);
			lookups.anyResults = true;
		}
	}
	for (const s of mod.searchBars) {
		if (isInQuery(s.query) || isInColumns(s.columns)) {
			lookups.searchBarIds.push(s.id);
			lookups.anyResults = true;
		}
	}
	for (const r of mod.relations) {
		for (const pgi of r.indexes) {
			if (!pgi.autoFki && !pgi.primaryKey && pgi.attributes.some(v => v.attributeId === atrId)) {
				lookups.pgIndexIds.push(pgi.id);
				lookups.anyResults = true;
			}
		}
	}
	for (const f of mod.forms) {
		if (isInQuery(f.query)) {
			lookups.formIdsQuery.push(f.id);
			lookups.anyResults = true;
		}
		if (f.actions.some(a => a.openForm !== null && a.openForm.attributeIdApply === atrId)) {
			lookups.formIdsActions.push(f.id);
			lookups.anyResults = true;
		}
		lookupInFields(f.id, f.fields);
	}
	for (const d of mod.docs) {
		if (isInQuery(d.query) ||
			d.sets.some(v => v.attributeId === atrId) ||
			d.states.some(v => v.conditions.some(c => c.side0.attributeId === atrId || c.side1.attributeId === atrId)) ||
			d.pages.some(v =>
				v.sets.some(s => s.attributeId === atrId) ||
				isInDocField(v.fieldFlow) ||
				(v.header.active && v.header.fieldGrid !== null && isInDocField(v.header.fieldGrid)) ||
				(v.footer.active && v.footer.fieldGrid !== null && isInDocField(v.footer.fieldGrid))
			)
		) {
			lookups.docIds.push(d.id);
			lookups.anyResults = true;
		}
	}
};

function getReferencesCollection(mod, collectionId, lookups) {
	const isInMenus = menus => menus.some(m => m.collections.some(c => c.collectionId === collectionId) || isInMenus(m.menus));
	const isInQuery = query => query !== null && isInFilters(query.filters);
	const isInColumns = columns => columns.some(v => v.content === 'query' && isInQuery(v.query));
	const isInFilters = filters => filters.some(v =>
		isInQuery(v.side0.query) ||
		isInQuery(v.side1.query) ||
		v.side0.collectionId === collectionId ||
		v.side1.collectionId === collectionId);

	const lookupInFields = (formId, fields) => {
		const add = fieldId => {
			if (lookups.formIdMapFieldIds[formId] === undefined)
				lookups.formIdMapFieldIds[formId] = [];

			lookups.formIdMapFieldIds[formId].push(fieldId);
			lookups.anyResults = true;
		};

		for (const f of fields) {
			switch (f.content) {
				case 'chart':    // fallthrough
				case 'variable':
					if (isInQuery(f.query) || isInColumns(f.columns))
						add(f.id);
					break;
				case 'calendar': // fallthrough
				case 'kanban':   // fallthrough
				case 'list':
					if (isInQuery(f.query) || isInColumns(f.columns) || f.collections.some(c => c.collectionId === collectionId))
						add(f.id);
					break;
				case 'data':
					if ((f.defCollection !== null && f.defCollection.collectionId === collectionId) ||
						(f.outsideIn !== undefined && (isInQuery(f.query) || isInColumns(f.columns)))) {

						add(f.id);
					}
					break;
				case 'map':
					if (f.layersData.some(l => isInQuery(l.query)))
						add(f.id);
					break;
				case 'container':
					lookupInFields(formId, f.fields);
					break;
				case 'tabs':
					for (const t of f.tabs) {
						lookupInFields(formId, t.fields);
					}
					break;
			}
		}
	};
	for (const f of mod.forms) {
		if (isInQuery(f.query)) {
			lookups.formIdsQuery.push(f.id);
			lookups.anyResults = true;
		}
		if (f.states.some(v => v.conditions.some(c =>
			c.side0.collectionId === collectionId ||
			c.side1.collectionId === collectionId))) {

			lookups.formIdsStates.push(f.id);
			lookups.anyResults = true;
		}
		lookupInFields(f.id, f.fields);
	}
	if (mod.menuTabs.some(t => isInMenus(t.menus))) {
		lookups.moduleMenus = true;
		lookups.anyResults = true;
	}
	for (const w of mod.widgets) {
		if (w.collection !== null && w.collection.collectionId === collectionId) {
			lookups.widgetIds.push(w.id);
			lookups.anyResults = true;
		}
	}
	for (const f of mod.jsFunctions) {
		if (f.codeFunction.includes(`.collection_read('${collectionId}'`) || f.codeFunction.includes(`.collection_update('${collectionId}'`)) {
			lookups.jsFunctionIds.push(f.id);
			lookups.anyResults = true;
		}
	}
};

function getReferencesDoc(mod, docId, lookups) {
	const lookupInFields = (formId, fields) => {
		const add = fieldId => {
			if (lookups.formIdMapFieldIds[formId] === undefined)
				lookups.formIdMapFieldIds[formId] = [];

			lookups.formIdMapFieldIds[formId].push(fieldId);
			lookups.anyResults = true;
		};
		for (const f of fields) {
			switch (f.content) {
				case 'button':
					if (f.openDoc !== null && f.openDoc.docIdOpen === docId)
						add(f.id);
					break;
				case 'container':
					lookupInFields(formId, f.fields);
					break;
				case 'tabs':
					for (const t of f.tabs) {
						lookupInFields(formId, t.fields);
					}
					break;
			}
		}
	};
	for (const f of mod.forms) {
		if (f.actions.some(v => v.openDoc !== null && v.openDoc.docIdOpen === docId)) {
			lookups.formIdsActions.push(f.id);
			lookups.anyResults = true;
		}
		lookupInFields(f.id, f.fields);
	}
	for (const f of mod.pgFunctions) {
		if (f.codeFunction.includes(`.pdf_create_attach('${docId}'`) || f.codeFunction.includes(`.pdf_create_export('${docId}'`)) {
			lookups.pgFunctionIds.push(f.id);
			lookups.anyResults = true;
		}
	}
};

function getReferencesForm(mod, formId, lookups) {
	const isInMenus = menus => menus.some(m => m.formId === formId || isInMenus(m.menus));
	const lookupInFields = (formIdParent, fields) => {
		const add = fieldId => {
			if (lookups.formIdMapFieldIds[formIdParent] === undefined)
				lookups.formIdMapFieldIds[formIdParent] = [];

			lookups.formIdMapFieldIds[formIdParent].push(fieldId);
			lookups.anyResults = true;
		};
		for (const f of fields) {
			switch (f.content) {
				case 'button':   // fallthrough
				case 'calendar': // fallthrough
				case 'kanban':
					if (f.openForm !== null && f.openForm.formIdOpen === formId)
						add(f.id);
					break;
				case 'list':
					if ((f.openForm !== null && f.openForm.formIdOpen === formId) || (f.openFormBulk !== null && f.openFormBulk.formIdOpen === formId))
						add(f.id);
					break;
				case 'data':
					if (f.outsideIn !== undefined && f.openForm !== null && f.openForm.formIdOpen === formId)
						add(f.id);
					break;
				case 'map':
					if (f.layersData.some(l => l.openForm !== null && l.openForm.formIdOpen === formId))
						add(f.id);
					break;
				case 'container':
					lookupInFields(formIdParent, f.fields);
					break;
				case 'tabs':
					for (const t of f.tabs) {
						lookupInFields(formIdParent, t.fields);
					}
					break;
			}
		}
	};

	if (mod.formId === formId || mod.startForms.some(v => v.formId === formId)) {
		lookups.moduleStartForms = true;
		lookups.anyResults = true;
	}
	if (mod.menuTabs.some(t => isInMenus(t.menus))) {
		lookups.moduleMenus = true;
		lookups.anyResults = true;
	}
	for (const c of mod.collections) {
		if (c.inHeader.some(h => h.openForm !== null && h.openForm.formIdOpen === formId)) {
			lookups.collectionIds.push(c.id);
			lookups.anyResults = true;
		}
	}
	for (const f of mod.forms) {
		if (f.actions.some(a => a.openForm !== null && a.openForm.formIdOpen === formId)) {
			lookups.formIdsActions.push(f.id);
			lookups.anyResults = true;
		}
		lookupInFields(f.id, f.fields);
	}
	for (const f of mod.jsFunctions) {
		if (f.codeFunction.includes(`.form_open('${formId}'`)) {
			lookups.jsFunctionIds.push(f.id);
			lookups.anyResults = true;
		}
	}
	for (const s of mod.searchBars) {
		if (s.openForm !== null && s.openForm.formIdOpen === formId) {
			lookups.searchBarIds.push(s.id);
			lookups.anyResults = true;
		}
	}
	for (const w of mod.widgets) {
		if (w.formId === formId || (w.collection !== null && w.collection.openForm !== null && w.collection.openForm.formIdOpen === formId)) {
			lookups.widgetIds.push(w.id);
			lookups.anyResults = true;
		}
	}
};

function getReferencesIcon(mod, iconId, lookups) {
	const isInMenus = menus => menus.some(m => m.iconId === iconId || isInMenus(m.menus));
	const lookupInFields = (formId, fields) => {
		const add = fieldId => {
			if (lookups.formIdMapFieldIds[formId] === undefined)
				lookups.formIdMapFieldIds[formId] = [];

			lookups.formIdMapFieldIds[formId].push(fieldId);
			lookups.anyResults = true;
		};
		for (const f of fields) {
			switch (f.content) {
				case 'container':
					lookupInFields(formId, f.fields);
					break;
				case 'tabs':
					if (f.tabs.some(t => t.iconId === iconId))
						add(f.id);

					for (const t of f.tabs) {
						lookupInFields(formId, t.fields);
					}
					break;
				default:
					if (f.iconId === iconId)
						add(f.id);
					break;
			}
		}
	};

	if (mod.iconId === iconId || mod.iconIdPwa1 === iconId || mod.iconIdPwa2 === iconId) {
		lookups.moduleIcons = true;
		lookups.anyResults = true;
	}
	if (mod.menuTabs.some(t => t.iconId === iconId || isInMenus(t.menus))) {
		lookups.moduleMenus = true;
		lookups.anyResults = true;
	}
	for (const c of mod.collections) {
		if (c.iconId === iconId) {
			lookups.collectionIds.push(c.id);
			lookups.anyResults = true;
		}
	}
	for (const f of mod.forms) {
		if (f.iconId === iconId) {
			lookups.formIds.push(f.id);
			lookups.anyResults = true;
		}
		if (f.actions.some(v => v.iconId === iconId)) {
			lookups.formIdsActions.push(f.id);
			lookups.anyResults = true;
		}
		lookupInFields(f.id, f.fields);
	}
	for (const r of mod.relations) {
		for (const a of r.attributes) {
			if (a.iconId === iconId) {
				lookups.attributeIds.push(a.id);
				lookups.anyResults = true;
			}
		}
	}
	for (const s of mod.searchBars) {
		if (s.iconId === iconId) {
			lookups.searchBarIds.push(s.id);
			lookups.anyResults = true;
		}
	}
	for (const t of mod.tags) {
		if (t.iconId === iconId) {
			lookups.tagIds.push(t.id);
			lookups.anyResults = true;
		}
	}
};

function getReferencesPgIndex(mod, pgIndexId, lookups) {
	const isInQuery = query => query !== null && query.lookups.some(v => v.pgIndexId === pgIndexId);
	const lookupInFields = (formId, fields) => {
		const add = fieldId => {
			if (lookups.formIdMapFieldIds[formId] === undefined)
				lookups.formIdMapFieldIds[formId] = [];

			lookups.formIdMapFieldIds[formId].push(fieldId);
			lookups.anyResults = true;
		};
		for (const f of fields) {
			switch (f.content) {
				case 'list':
					if (isInQuery(f.query))
						add(f.id);
					break;
				case 'container':
					lookupInFields(formId, f.fields);
					break;
				case 'tabs':
					for (const t of f.tabs) {
						lookupInFields(formId, t.fields);
					}
					break;
			}
		}
	};
	for (const a of mod.apis) {
		if (isInQuery(a.query)) {
			lookups.apiIds.push(a.id);
			lookups.anyResults = true;
		}
	}
	for (const f of mod.forms) {
		if (isInQuery(f.query)) {
			lookups.formIdsQuery.push(f.id);
			lookups.anyResults = true;
		}
		lookupInFields(f.id, f.fields);
	}
};

function getReferencesJsFunction(mod, fncId, lookups) {

	const lookupInFields = (formId, fields) => {
		const add = fieldId => {
			if (lookups.formIdMapFieldIds[formId] === undefined)
				lookups.formIdMapFieldIds[formId] = [];

			lookups.formIdMapFieldIds[formId].push(fieldId);
			lookups.anyResults = true;
		};

		for (const f of fields) {
			switch (f.content) {
				case 'button': // fallthrough
				case 'data':   // fallthrough
				case 'variable':
					if (f.jsFunctionId === fncId)
						add(f.id);
					break;
				case 'container':
					lookupInFields(formId, f.fields);
					break;
				case 'tabs':
					for (const t of f.tabs) {
						lookupInFields(formId, t.fields);
					}
					break;
			}
		}
	};

	for (const f of mod.jsFunctions) {
		if (f.codeFunction.includes(`.call_frontend('${fncId}'`)) {
			lookups.jsFunctionIds.push(f.id);
			lookups.anyResults = true;
		}
	}
	for (const e of mod.clientEvents) {
		if (e.jsFunctionId === fncId) {
			lookups.moduleClientEvents = true;
			lookups.anyResults = true;
			break;
		}
	}
	for (const f of mod.forms) {
		if (f.actions.some(v => v.jsFunctionId === fncId)) {
			lookups.formIdsActions.push(f.id);
			lookups.anyResults = true;
		}
		if (f.functions.some(v => v.jsFunctionId === fncId)) {
			lookups.formIdsFunctions.push(f.id);
			lookups.anyResults = true;
		}
		lookupInFields(f.id, f.fields);
	}
	if (mod.jsFunctionIdOnLogin === fncId) {
		lookups.moduleFncOnLogin = true;
		lookups.anyResults = true;
	}
};

function getReferencesPgFunction(mod, fncId, lookups) {
	const isInColumns = columns => columns.some(v => v.pgFunctionId === fncId);
	const isInDocColumns = columns => columns.some(v => v.pgFunctionId === fncId);
	const isInDocField = field => {
		switch (field.content) {
			case 'list': return isInDocColumns(field.columns);
			case 'grid':       // fallthrough
			case 'gridFooter': // fallthrough
			case 'gridHeader': // fallthrough
			case 'flowBody':   // fallthrough
			case 'flow':
				for (const f of field.fields) {
					if (isInDocField(f))
						return true;
				}
				break;
		}
		return false;
	};
	const lookupInFields = (formId, fields) => {
		const add = fieldId => {
			if (lookups.formIdMapFieldIds[formId] === undefined)
				lookups.formIdMapFieldIds[formId] = [];

			lookups.formIdMapFieldIds[formId].push(fieldId);
			lookups.anyResults = true;
		};

		for (const f of fields) {
			switch (f.content) {
				case 'calendar':
					if (isInColumns(f.columns))
						add(f.id);
					break;
				case 'chart':
					if (isInColumns(f.columns))
						add(f.id);
					break;
				case 'container':
					lookupInFields(formId, f.fields);
					break;
				case 'data':
					if (f.columns !== undefined && isInColumns(f.columns))
						add(f.id);
					break;
				case 'kanban':
					if (isInColumns(f.columns))
						add(f.id);
					break;
				case 'list':
					if (isInColumns(f.columns))
						add(f.id);
					break;
				case 'tabs':
					for (const t of f.tabs) {
						lookupInFields(formId, t.fields);
					}
					break;
			}
		}
	};
	for (const d of mod.docs) {
		if (
			d.pages.some(v =>
				isInDocField(v.fieldFlow) ||
				(v.header.active && v.header.fieldGrid !== null && isInDocField(v.header.fieldGrid)) ||
				(v.footer.active && v.footer.fieldGrid !== null && isInDocField(v.footer.fieldGrid))
			)
		) {
			lookups.docIds.push(d.id);
			lookups.anyResults = true;
		}
	}
	for (const r of mod.relations) {
		if (r.policies.some(v => fncId === v.pgFunctionIdExcl || fncId === v.pgFunctionIdIncl)) {
			lookups.relationIdsPolicies.push(r.id);
			lookups.anyResults = true;
		}
	}
	for (const f of mod.pgFunctions) {
		if (f.codeFunction.includes(`.[${fncId}](`)) {
			lookups.pgFunctionIds.push(f.id);
			lookups.anyResults = true;
		}
	}
	for (const f of mod.jsFunctions) {
		if (f.codeFunction.includes(`.call_backend('${fncId}'`)) {
			lookups.jsFunctionIds.push(f.id);
			lookups.anyResults = true;
		}
	}
	for (const t of mod.pgTriggers) {
		if (t.pgFunctionId === fncId) {
			lookups.pgTriggerIds.push(t.id);
			lookups.anyResults = true;
		}
	}
	for (const e of mod.clientEvents) {
		if (e.pgFunctionId === fncId) {
			lookups.moduleClientEvents = true;
			lookups.anyResults = true;
			break;
		}
	}
	if (mod.pgFunctionIdLoginSync === fncId) {
		lookups.moduleFncLoginSync = true;
		lookups.anyResults = true;
	}
	for (const f of mod.forms) {
		lookupInFields(f.id, f.fields);
	}
};

function getReferencesPreset(mod, presetId, lookups) {
	const isInQuery = query => query !== null && isInFilters(query.filters);
	const isInColumns = columns => columns.some(v => v.content === 'query' && isInQuery(v.query));
	const isInFilters = filters => filters.some(v =>
		isInQuery(v.side0.query) ||
		isInQuery(v.side1.query) ||
		v.side0.presetId === presetId ||
		v.side1.presetId === presetId);

	const isInDocColumns = columns => columns.some(c => c.content === 'query' && isInQuery(c.query));
	const isInDocField = field => {
		switch (field.content) {
			case 'list': return isInDocColumns(field.columns) || isInQuery(field.query);
			case 'grid':       // fallthrough
			case 'gridFooter': // fallthrough
			case 'gridHeader': // fallthrough
			case 'flowBody':   // fallthrough
			case 'flow':
				for (const f of field.fields) {
					if (isInDocField(f))
						return true;
				}
				break;
		}
		return false;
	};

	const lookupInFields = (formId, fields) => {
		const add = fieldId => {
			if (lookups.formIdMapFieldIds[formId] === undefined)
				lookups.formIdMapFieldIds[formId] = [];

			lookups.formIdMapFieldIds[formId].push(fieldId);
			lookups.anyResults = true;
		};

		for (const f of fields) {
			switch (f.content) {
				case 'chart':    // fallthrough
				case 'calendar': // fallthrough
				case 'kanban':   // fallthrough
				case 'list':     // fallthrough
				case 'variable':
					if (isInQuery(f.query) || isInColumns(f.columns))
						add(f.id);
					break;
				case 'data':
					if (f.outsideIn !== undefined && (f.defPresetIds.includes(presetId) || isInQuery(f.query) || isInColumns(f.columns))) {
						add(f.id);
					}
					break;
				case 'map':
					if (f.layersData.some(l => isInQuery(l.query)))
						add(f.id);
					break;
				case 'container':
					lookupInFields(formId, f.fields);
					break;
				case 'tabs':
					for (const t of f.tabs) {
						lookupInFields(formId, t.fields);
					}
					break;
			}
		}
	};
	for (const a of mod.apis) {
		if (isInQuery(a.query) || isInColumns(a.columns)) {
			lookups.apiIds.push(a.id);
			lookups.anyResults = true;
		}
	}
	for (const c of mod.collections) {
		if (isInQuery(c.query) || isInColumns(c.columns)) {
			lookups.collectionIds.push(c.id);
			lookups.anyResults = true;
		}
	}
	for (const d of mod.docs) {
		if (isInQuery(d.query) ||
			d.states.some(v => v.conditions.some(c => c.side0.presetId === presetId || c.side1.presetId === presetId)) ||
			d.pages.some(v =>
				isInDocField(v.fieldFlow) ||
				(v.header.active && v.header.fieldGrid !== null && isInDocField(v.header.fieldGrid)) ||
				(v.footer.active && v.footer.fieldGrid !== null && isInDocField(v.footer.fieldGrid))
			)
		) {
			lookups.docIds.push(d.id);
			lookups.anyResults = true;
		}
	}
	for (const f of mod.forms) {
		if (f.presetIdOpen === presetId) {
			lookups.formIds.push(f.id);
			lookups.anyResults = true;
		}
		if (isInQuery(f.query)) {
			lookups.formIdsQuery.push(f.id);
			lookups.anyResults = true;
		}
		if (f.states.some(v => v.conditions.some(c => c.side0.presetId === presetId || c.side1.presetId === presetId))) {
			lookups.formIdsStates.push(f.id);
			lookups.anyResults = true;
		}
		lookupInFields(f.id, f.fields);
	}
	for (const r of mod.relations) {
		for (const p of r.presets) {
			if (p.values.some(v => v.presetIdRefer === presetId)) {
				lookups.presetIds.push(p.id);
				lookups.anyResults = true;
			}
		}
	}
	for (const s of mod.searchBars) {
		if (isInQuery(s.query) || isInColumns(s.columns)) {
			lookups.searchBarIds.push(s.id);
			lookups.anyResults = true;
		}
	}
};

function getReferencesRelation(mod, relId, lookups) {
	const isInQuery = query =>
		query !== null && (
			query.relationId === relId ||
			isInFilters(query.filters) ||
			query.joins.some(v => v.relationId === relId) ||
			query.choices.some(v => isInFilters(v.filters))
		);
	const isInColumns = columns => columns.some(v => v.content === 'query' && isInQuery(v.query));
	const isInFilters = filters => filters.some(v => isInQuery(v.side0.query) || isInQuery(v.side1.query));

	const isInDocColumns = columns => columns.some(c => c.content === 'query' && isInQuery(c.query));
	const isInDocField = field => {
		switch (field.content) {
			case 'list': return isInDocColumns(field.columns) || isInQuery(field.query);
			case 'grid':       // fallthrough
			case 'gridFooter': // fallthrough
			case 'gridHeader': // fallthrough
			case 'flowBody':   // fallthrough
			case 'flow':
				for (const f of field.fields) {
					if (isInDocField(f))
						return true;
				}
				break;
		}
		return false;
	};

	const lookupInFields = (formId, fields) => {
		const add = fieldId => {
			if (lookups.formIdMapFieldIds[formId] === undefined)
				lookups.formIdMapFieldIds[formId] = [];

			lookups.formIdMapFieldIds[formId].push(fieldId);
			lookups.anyResults = true;
		};

		for (const f of fields) {
			switch (f.content) {
				case 'calendar': // fallthrough
				case 'chart':    // fallthrough
				case 'kanban':   // fallthrough
				case 'list':     // fallthrough
				case 'variable':
					if (isInQuery(f.query) || isInColumns(f.columns))
						add(f.id);
					break;
				case 'data':
					if (f.outsideIn !== undefined && (isInQuery(f.query) || isInColumns(f.columns)))
						add(f.id);
					break;
				case 'map':
					if (f.layersData.some(l => isInQuery(l.query)))
						add(f.id);
					break;
				case 'container':
					lookupInFields(formId, f.fields);
					break;
				case 'tabs':
					for (const t of f.tabs) {
						lookupInFields(formId, t.fields);
					}
					break;
			}
		}
	};

	// triggers, indexes & presets cascade with relation deletion
	// checking for these references is as easy as clicking on the trigger/index/preset tab

	for (const a of mod.apis) {
		if (isInQuery(a.query) || isInColumns(a.columns)) {
			lookups.apiIds.push(a.id);
			lookups.anyResults = true;
		}
	}
	for (const d of mod.docs) {
		if (isInQuery(d.query) ||
			d.pages.some(v =>
				isInDocField(v.fieldFlow) ||
				(v.header.active && v.header.fieldGrid !== null && isInDocField(v.header.fieldGrid)) ||
				(v.footer.active && v.footer.fieldGrid !== null && isInDocField(v.footer.fieldGrid))
			)
		) {
			lookups.docIds.push(d.id);
			lookups.anyResults = true;
		}
	}
	for (const r of mod.relations) {
		if (r.attributes.some(v => v.relationshipId === relId && v.relationId !== relId)) {
			lookups.relationIdsShips.push(r.id);
			lookups.anyResults = true;
		}
	}
	for (const c of mod.collections) {
		if (isInQuery(c.query) || isInColumns(c.columns)) {
			lookups.collectionIds.push(c.id);
			lookups.anyResults = true;
		}
	}
	for (const f of mod.forms) {
		if (isInQuery(f.query)) {
			lookups.formIdsQuery.push(f.id);
			lookups.anyResults = true;
		}
		lookupInFields(f.id, f.fields);
	}
	for (const f of mod.pgFunctions) {
		// finds attribute as placeholder [REL_ID] as well as in function calls (instance.data_log_delete('REL_ID', ...))
		if (f.codeFunction.includes(relId)) {
			lookups.pgFunctionIds.push(f.id);
			lookups.anyResults = true;
		}
	}
	for (const t of mod.pgTriggers) {
		if (t.relationId === relId) {
			lookups.pgTriggerIds.push(t.id);
			lookups.anyResults = true;
		}
	}
	for (const s of mod.searchBars) {
		if (isInQuery(s.query) || isInColumns(s.columns)) {
			lookups.searchBarIds.push(s.id);
			lookups.anyResults = true;
		}
	}
};

function getReferencesRole(mod, roleId, lookups) {
	const isInQuery = query => query !== null && isInFilters(query.filters);
	const isInColumns = columns => columns.some(v => v.content === 'query' && isInQuery(v.query));
	const isInFilters = filters => filters.some(v =>
		isInQuery(v.side0.query) ||
		isInQuery(v.side1.query) ||
		v.side0.roleId === roleId ||
		v.side1.roleId === roleId);

	const lookupInFields = (formId, fields) => {
		const add = fieldId => {
			if (lookups.formIdMapFieldIds[formId] === undefined)
				lookups.formIdMapFieldIds[formId] = [];

			lookups.formIdMapFieldIds[formId].push(fieldId);
			lookups.anyResults = true;
		};

		for (const f of fields) {
			switch (f.content) {
				case 'chart':    // fallthrough
				case 'calendar': // fallthrough
				case 'kanban':   // fallthrough
				case 'list':     // fallthrough
				case 'variable':
					if (isInQuery(f.query) || isInColumns(f.columns))
						add(f.id);
					break;
				case 'data':
					if (f.outsideIn !== undefined && (isInQuery(f.query) || isInColumns(f.columns))) {
						add(f.id);
					}
					break;
				case 'map':
					if (f.layersData.some(l => isInQuery(l.query)))
						add(f.id);
					break;
				case 'container':
					lookupInFields(formId, f.fields);
					break;
				case 'tabs':
					for (const t of f.tabs) {
						lookupInFields(formId, t.fields);
					}
					break;
			}
		}
	};
	if (mod.startForms.some(v => v.roleId === roleId)) {
		lookups.moduleStartForms = true;
		lookups.anyResults = true;
	}
	for (const a of mod.apis) {
		if (isInQuery(a.query) || isInColumns(a.columns)) {
			lookups.apiIds.push(a.id);
			lookups.anyResults = true;
		}
	}
	for (const c of mod.collections) {
		if (isInQuery(c.query) || isInColumns(c.columns)) {
			lookups.collectionIds.push(c.id);
			lookups.anyResults = true;
		}
	}
	for (const f of mod.forms) {
		if (isInQuery(f.query)) {
			lookups.formIdsQuery.push(f.id);
			lookups.anyResults = true;
		}
		if (f.states.some(v => v.conditions.some(c => c.side0.roleId === roleId || c.side1.roleId === roleId))) {
			lookups.formIdsStates.push(f.id);
			lookups.anyResults = true;
		}
		lookupInFields(f.id, f.fields);
	}
	for (const f of mod.jsFunctions) {
		// finds role in function calls (app.has_role('ROLE_ID', ...))
		if (f.codeFunction.includes(roleId)) {
			lookups.jsFunctionIds.push(f.id);
			lookups.anyResults = true;
		}
	}
	for (const f of mod.pgFunctions) {
		// finds role in function calls (instance.has_role('ROLE_ID', ...))
		if (f.codeFunction.includes(roleId)) {
			lookups.pgFunctionIds.push(f.id);
			lookups.anyResults = true;
		}
	}
	for (const r of mod.relations) {
		if (r.policies.some(v => roleId === v.roleId || roleId === v.roleId)) {
			lookups.relationIdsPolicies.push(r.id);
			lookups.anyResults = true;
		}
	}
	for (const r of mod.roles) {
		if (r.childrenIds.includes(roleId)) {
			lookups.roleIds.push(r.id);
			lookups.anyResults = true;
		}
	}
	for (const s of mod.searchBars) {
		if (isInQuery(s.query) || isInColumns(s.columns)) {
			lookups.searchBarIds.push(s.id);
			lookups.anyResults = true;
		}
	}
};
