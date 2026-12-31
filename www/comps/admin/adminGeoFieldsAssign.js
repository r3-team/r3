import { getFieldMap } from '../shared/form.js';
import { srcBase64 } from '../shared/image.js';
import { getCaption } from '../shared/language.js';
import MyAdminGeoFieldAssign from './adminGeoFieldAssign.js';

const MyAdminGeoFieldsAssignEntry = {
	name: 'my-admin-geo-fields-assign-entry',
	template: `<div class="entry clickable"
		@click="$emit('open')"
		:key="field.id"
		:title
	>
		<my-button
			:active="false"
			:image="module.iconId === null ? 'module.png' : ''"
			:imageBase64="module.iconId !== null ? srcBase64(iconIdMap[module.iconId].file) : ''"
			:naked="true"
		/>
		<div class="lines">
			<span>{{ title }}</span>
			<span class="subtitle" v-if="titleSub !== ''">{{ titleSub }}</span>
		</div>
	</div>`,
	props: {
		field: { type: Object, required: true },
		formId: { type: String, required: true },
	},
	emits: ['open'],
	computed: {
		title: s => {
			//	<img class="module-icon" :src="srcBase64Icon(module.iconId,'images/module.png')" />
			const formTitle = s.getCaption('formTitle', s.form.moduleId, s.form.id, s.form.captions);
			const moduleTitle = s.getCaption('moduleTitle', s.module.id, s.module.id, s.module.captions, s.module.name);
			return `${moduleTitle}: ${formTitle}`;
		},
		titleSub: s => {
			let fieldTitle = s.getCaption('fieldTitle', s.form.moduleId, s.field.id, s.field.captions);
			if (fieldTitle === '' && s.field.content === 'data') {
				const atr = s.attributeIdMap[s.field.attributeId];
				fieldTitle = s.getCaption('attributeTitle', s.form.moduleId, s.field.attributeId, atr.captions, atr.name);
			}
			return fieldTitle;
		},

		// simple
		form: s => s.formIdMap[s.formId],
		module: s => s.moduleIdMap[s.form.moduleId],

		// stores
		attributeIdMap: s => s.$store.getters['schema/attributeIdMap'],
		formIdMap: s => s.$store.getters['schema/formIdMap'],
		iconIdMap: s => s.$store.getters['schema/iconIdMap'],
		moduleIdMap: s => s.$store.getters['schema/moduleIdMap'],
	},
	methods: {
		// externals
		getCaption,
		srcBase64,
	}
};

export default {
	name: 'my-admin-geo-fields-assign',
	components: { MyAdminGeoFieldAssign, MyAdminGeoFieldsAssignEntry },
	template: `<div class="admin-geo-fields-assign contentBox grow">
		<div class="top lower">
			<div class="area">
				<my-button image="refresh.png"
					@trigger="get"
					:caption="capGen.button.refresh"
				/>
			</div>
			<my-button image="warning.png"
				v-if="!isGeoEnabled"
				@trigger="showHelp(capApp.dialog.geoFeaturesDisabled)"
				:cancel="true"
				:caption="capApp.geoFeaturesDisabled"
			/>
			<div class="area" />
		</div>
		<div class="content grow">
			<div class="generic-entry-list wide">
				<template v-for="(fields,formId) in formIdMapFields">
					<my-admin-geo-fields-assign-entry
						v-for="f in fields"
						@open="open(formId,f.id)"
						:field=f
						:formId
					/>
				</template>
			</div>
		</div>

		<my-admin-geo-field-assign
			v-if="fieldOpen !== null"
			@close="close"
			:fieldOpen
			:layersBaseIdMap
			:moduleIdOpen
		/>
	</div>`,
	data() {
		return {
			fieldOpen: null,
			layersBaseIdMap: {},
			moduleIdOpen: null
		};
	},
	computed: {
		formIdMapFields: s => {
			const out = {};
			const parseFields = (formId, fields) => {
				for (const f of fields) {
					switch (f.content) {
						case 'container':
							parseFields(formId, f.fields);
							continue;
						case 'tabs':
							for (const t of f.tabs) {
								parseFields(formId, t.fields);
							}
							continue;
						case 'map':
							if (out[formId] === undefined)
								out[formId] = [];

							out[formId].push(f);
					}
				}
			};
			for (const modId in s.moduleIdMap) {
				for (const form of s.moduleIdMap[modId].forms) {
					parseFields(form.id, form.fields);
				}
			}
			return out;
		},

		// stores
		capApp: s => s.$store.getters.captions.admin.geo,
		capGen: s => s.$store.getters.captions.generic,
		formIdMap: s => s.$store.getters['schema/formIdMap'],
		isGeoEnabled: s => s.$store.getters.isGeoEnabled,
		moduleIdMap: s => s.$store.getters['schema/moduleIdMap'],
	},
	mounted() {
		this.get();
	},
	methods: {
		// externals
		getFieldMap,

		// actions
		close() {
			this.fieldOpen = null;
		},
		open(formId, fieldId) {
			const form = this.formIdMap[formId];
			const fieldsIdMap = this.getFieldMap(form.fields);
			if (fieldsIdMap[fieldId] !== undefined) {
				this.fieldOpen = fieldsIdMap[fieldId];
				this.moduleIdOpen = form.moduleId;
			}
		},
		showHelp(msg) {
			this.$store.commit('dialog', { captionBody: msg, captionTop: this.capGen.information });
		},

		// backend calls
		get() {
			ws.send('geoLayerBase', 'get', null, true).then(
				res => { this.layersBaseIdMap = res.payload; },
				this.$root.genericError
			);
		}
	}
};
