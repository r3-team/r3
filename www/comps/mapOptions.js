import { getCaption } from './shared/language.js';

export default {
	name: 'my-map-options',
	template: `<table class="generic-table-vertical fullWidth">
		<tbody>
			<tr>
				<td>{{ capGen.layersData }}</td>
				<td>
					<draggable handle=".dragAnchor" group="layersData" animation="100" itemKey="item => item" class="column gap"
						v-model="layerDataIdsOrderedDrag"
						:fallbackOnBody="true"
					>
						<template #item="{element,index}">
							<div class="row centered gap">
								<img class="dragAnchor" src="images/drag.png" />
								<span>{{ getCaption('fieldMapLayerDataTitle',moduleId,element,layerDataIdMap[element].captions,capGen.layer + ' ' + (index+1)) }}</span>
							</div>
						</template>
					</draggable>
				</td>
			</tr>
		</tbody>
	</table>`,
	props: {
		layerDataIdMap: { type: Object, required: true },
		layerDataIdsHidden: { type: Array, required: true },
		layerDataIdsOrdered: { type: Array, required: true },
		moduleId: { type: String, required: true },
	},
	emits: ['update:layerDataIdsOrdered'],
	computed: {
		// inputs
		layerDataIdsOrderedDrag: {
			get() { return this.layerDataIdsOrdered; },
			set(v) { this.$emit('update:layerDataIdsOrdered', v); }
		},

		// simple

		// stores
		capApp: s => s.$store.getters.captions.map,
		capGen: s => s.$store.getters.captions.generic,
	},
	methods: {
		// externals
		getCaption
	}
};
