import MyInputColorWrap from '../inputColorWrap.js';
import { getTemplateQuery } from '../shared/builderTemplate.js';
import { getJoinsIndexMap } from '../shared/query.js';

import MyBuilderCaption from './builderCaption.js';
import MyBuilderIndexAttributeInput from './builderIndexAttributeInput.js';
import MyBuilderOpenForm from './builderOpenForm.js';
import MyBuilderQuery from './builderQuery.js';

const atrContentColor = ['varchar', 'text'];
const atrContentGeo = ['geometry', 'geometry_LINESTRING', 'geometry_MULTIPOINT',
	'geometry_MULTILINESTRING', 'geometry_MULTIPOLYGON', 'geometry_POINT', 'geometry_POLYGON'];
const atrContentImage = ['files'];
const atrContentLabel = ['varchar', 'text'];

export default {
	name: 'my-builder-field-options-map-layer-data',
	components: {
		MyInputColorWrap, MyBuilderCaption, MyBuilderIndexAttributeInput,
		MyBuilderOpenForm, MyBuilderQuery
	},
	template: `<table>
		<tbody>
			<tr>
				<td colspan="2">
					<my-builder-query
						@update:modelValue="layer.query = $event"
						:allowChoices="false"
						:allowFixedLimit="false"
						:builderLanguage
						:entityIdMapRef
						:fieldIdMap
						:filtersDisable="['formState','getter','globalSearch']"
						:formId
						:moduleId
						:modelValue="query"
						:readonly
					/>
				</td>
			</tr>
			<template v-if="layer.query !== null && layer.query.relationId !== null">
				<tr>
					<td>{{ capGen.title }}</td>
					<td>
						<my-builder-caption
							v-model="layer.captions.fieldMapLayerDataTitle"
							:language="builderLanguage"
							:readonly
						/>
					</td>
				</tr>
				<tr>
					<td>{{ capGen.colorFill }}</td>
					<td>
						<my-input-color-wrap
							v-model="layer.colorFill"
							:allowNull="false"
							:readonly
						/>
					</td>
				</tr>
				<tr>
					<td>{{ capGen.attributeGeo }}*</td>
					<td>
						<my-builder-index-attribute-input
							v-model:attributeId="layer.attributeIdData"
							v-model:relationIndex="layer.indexData"
							:attributeContentWhitelist="atrContentGeo"
							:joins="layer.query.joins"
							:readonly
						/>
					</td>
				</tr>
				<tr>
					<td>{{ capGen.attributeColor }}</td>
					<td>
						<my-builder-index-attribute-input
							v-model:attributeId="layer.attributeIdDataColor"
							v-model:relationIndex="layer.indexDataColor"
							:attributeContentWhitelist="atrContentColor"
							:joins="layer.query.joins"
							:readonly
						/>
					</td>
				</tr>
				<tr>
					<td>{{ capGen.attributeIcon }}</td>
					<td>
						<my-builder-index-attribute-input
							v-model:attributeId="layer.attributeIdDataImage"
							v-model:relationIndex="layer.indexDataImage"
							:attributeContentWhitelist="atrContentImage"
							:joins="layer.query.joins"
							:readonly
						/>
					</td>
				</tr>
				<tr>
					<td>{{ capGen.attributeLabel }}</td>
					<td>
						<my-builder-index-attribute-input
							v-model:attributeId="layer.attributeIdDataLabel"
							v-model:relationIndex="layer.indexDataLabel"
							:attributeContentWhitelist="atrContentLabel"
							:joins="layer.query.joins"
							:readonly
						/>
					</td>
				</tr>
				<tr>
					<td>{{ capGen.openForm }}</td>
					<td>
						<my-builder-open-form
							v-model="layer.openForm"
							:allowNewRecords="true"
							:allowPopUpInline="true"
							:joinsIndexMap
							:joinsIndexMapField
							:module
							:readonly
						/>
					</td>
				</tr>
			</template>
			<tr>
				<td colspan="2">
					<div class="row gap centered space-between">
						<my-button-group :group="buttonGroupMove" />
						<my-button image="delete.png"
							@trigger="$emit('remove')"
							:cancel="true"
							:caption="capGen.button.delete"
						/>
					</div>
				</td>
			</tr>
		</tbody>
	</table>`,
	props: {
		builderLanguage: { type: String, required: true },
		entityIdMapRef: { type: Object, required: true },
		fieldIdMap: { type: Object, required: true },
		formId: { type: String, required: true },
		isFirst: { type: Boolean, required: true },
		isLast: { type: Boolean, required: true },
		joinsIndexMap: { type: Object, required: true },
		modelValue: { type: Object, required: true },
		moduleId: { type: String, required: true },
		readonly: { type: Boolean, required: true },
	},
	emits: ['move', 'remove', 'update:modelValue'],
	computed: {
		buttonGroupMove: s => [{
			image: 'arrowLeft.png',
			isReadonly: s.readonly || s.isFirst,
			onClickLeft: () => s.$emit('move', s.layer.id, false)
		}, {
			image: 'arrowRight.png',
			isReadonly: s.readonly || s.isLast,
			onClickLeft: () => s.$emit('move', s.layer.id, true)
		}],

		// inputs
		layer: { // this method updates obj directly
			get() { return this.modelValue; },
			set(v) { this.$emit('update:modelValue', v); }
		},

		// simple
		atrContentColor: () => atrContentColor,
		atrContentGeo: () => atrContentGeo,
		atrContentImage: () => atrContentImage,
		atrContentLabel: () => atrContentLabel,
		query: s => s.layer.query !== null ? s.layer.query : s.getTemplateQuery(),
		joinsIndexMapField: s => s.layer.query !== null ? s.getJoinsIndexMap(s.layer.query.joins) : {},
		module: s => s.moduleIdMap[s.moduleId],

		// stores
		capApp: s => s.$store.getters.captions.builder.form,
		capGen: s => s.$store.getters.captions.generic,
		moduleIdMap: s => s.$store.getters['schema/moduleIdMap'],
	},
	methods: {
		// externals
		getJoinsIndexMap,
		getTemplateQuery,
	}
};
