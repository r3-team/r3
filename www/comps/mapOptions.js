import { getCaption } from './shared/language.js';

export default {
	name: 'my-map-options',
	template: `<table class="generic-table-vertical fullWidth">
		<tbody>
			<tr><td><my-label image="database.png" :caption="capGen.layersData" :large="true" /></td></tr>
			<tr>
				<td>
					<table class="fullWidth">
						<thead>
							<tr>
								<th colspan="2"><my-label image="sort.png" :caption="capGen.order" /></th>
								<th><my-label image="visible1.png" :caption="capGen.visibility" /></th>
								<th><my-label image="search.png" :caption="capGen.zoomMin" /></th>
								<th><my-label image="search.png" :caption="capGen.zoomMax" /></th>
							</tr>
						</thead>
						<draggable handle=".dragAnchor" group="layersData" animation="100" itemKey="item => item" tag="tbody"
							v-model="layerDataIdsOrderedDrag"
							:fallbackOnBody="true"
						>
							<template #item="{element,index}">
								<tr>
									<td class="minimum"><img class="dragAnchor" src="images/drag.png" /></td>
									<td>{{ getCaption('fieldMapLayerDataTitle',moduleId,element,layerDataIdMap[element].captions,capGen.layer + ' ' + (index+1)) }}</td>
									<td>
										<my-bool
											@update:modelValue="$emit('update:layerDataIdHidden',element)"
											:modelValue="!layerDataIdsHidden.includes(element)"
										/>
									</td>
									<td>
										<div class="row gap centered">
											<input type="range"
												@input="$emit('update:layerDataLoginOption',element,'zoomMin',parseInt($event.target.value,10))"
												:max="zoomMax"
												:min="zoomMin"
												:value="layerDataIdMapOptions[element]?.zoomMin ?? zoomMin"
											/>
											<span>{{ layerDataIdMapOptions[element]?.zoomMin ?? zoomMin }}</span>
										</div>
									</td>
									<td>
										<div class="row gap centered">
											<input type="range"
												@input="$emit('update:layerDataLoginOption',element,'zoomMax',parseInt($event.target.value,10))"
												:max="zoomMax"
												:min="zoomMin"
												:value="layerDataIdMapOptions[element]?.zoomMax ?? zoomMax"
											/>
											<span>{{ layerDataIdMapOptions[element]?.zoomMax ?? zoomMax }}</span>
										</div>
									</td>
								</tr>
							</template>
						</draggable>
					</table>
				</td>
			</tr>
			<tr><td><my-label image="search.png" :caption="capApp.zoomMap.replace('{ZOOM}',zoom)" :large="true" /></td></tr>
		</tbody>
	</table>`,
	props: {
		layerDataIdMap: { type: Object, required: true },
		layerDataIdMapOptions: { type: Object, required: true }, // data layer options (combines login & instance options)
		layerDataIdsHidden: { type: Array, required: true },
		layerDataIdsOrdered: { type: Array, required: true },
		moduleId: { type: String, required: true },
		zoom: { type: Number, required: true },
		zoomMax: { type: Number, required: true },
		zoomMin: { type: Number, required: true },
	},
	emits: ['update:layerDataIdsOrdered', 'update:layerDataIdHidden', 'update:layerDataOptionZoomMax', 'update:layerDataLoginOption'],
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
