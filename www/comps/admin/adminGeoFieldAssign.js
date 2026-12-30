import MyInputDecimal from '../inputDecimal.js';
import { dialogCloseAsk, dialogDeleteAsk } from '../shared/dialog.js';
import { deepIsEqual } from '../shared/generic.js';
import { getCaption } from '../shared/language.js';
import {
	getTemplateGeoLayerBaseOption,
	getTemplateGeoLayerDataOption
} from '../shared/templates.js';

export default {
	name: 'my-admin-geo-field-assign',
	components: { MyInputDecimal },
	template: `<div class="app-sub-window under-header at-top with-margin" v-if="isReady" @mousedown.self="closeAsk">

		<div class="contentBox admin-geo-field-assign scroll float">
			<div class="top">
				<div class="area nowrap">
					<img class="icon" src="images/map.png" />
					<h1 class="title">{{ capApp.title }}</h1>
				</div>
				<div class="area">
					<my-button image="cancel.png"
						@trigger="closeAsk"
						:cancel="true"
					/>
				</div>
			</div>
			<div class="top lower">
				<div class="area">
					<my-button image="save.png"
						@trigger="set"
						:active="isSaveAllowed"
						:caption="capGen.button.save"
					/>
					<my-button image="refresh.png"
						@trigger="get"
						:active="isChanged"
						:caption="capGen.button.refresh"
					/>
				</div>
			</div>
			<div class="content no-padding default-inputs">
				<table class="generic-table-vertical">
					<tbody>
						<tr>
							<td>{{ capApp.srid }}*</td>
							<td><my-input-decimal v-model="fieldAssign.srid" :min="0" :allowNull="false" :lengthFract="0" /></td>
							<td><my-button image="question.png" @trigger="showHelp(capApp.sridHint)" /></td>
						</tr>
						<tr>
							<td>{{ capApp.coordinates }}*</td>
							<td>
								<div class="row gap centered">
									<my-input-decimal class="short" v-model="fieldAssign.coordLat" :min="0" :allowNull="false" :lengthFract="5" />
									<my-input-decimal class="short" v-model="fieldAssign.coordLon" :min="0" :allowNull="false" :lengthFract="5" />
								</div>
							</td>
							<td><my-button image="question.png" @trigger="showHelp(capApp.coordinatesHint)" /></td>
						</tr>
						<tr>
							<td>{{ capGen.zoomMin }}*</td>
							<td><my-input-decimal class="short" v-model="fieldAssign.zoomMin" :min="0" :allowNull="false" :lengthFract="1" /></td>
							<td><my-button image="question.png" @trigger="showHelp(capApp.zoomMinHint)" /></td>
						</tr>
						<tr>
							<td>{{ capGen.zoomMax }}*</td>
							<td><my-input-decimal class="short" v-model="fieldAssign.zoomMax" :min="0" :allowNull="false" :lengthFract="1" /></td>
							<td><my-button image="question.png" @trigger="showHelp(capApp.zoomMaxHint)" /></td>
						</tr>
						<tr>
							<td>{{ capGen.zoomDef }}*</td>
							<td colspan="2">
								<div class="row gap centered">
									<input class="short" type="range"
										@input="fieldAssign.zoom = parseInt($event.target.value,10)"
										:max="fieldAssign.zoomMax"
										:min="fieldAssign.zoomMin"
										:value="fieldAssign.zoom"
									/>
									<span>{{ fieldAssign.zoom }}</span>
								</div>
							</td>
						</tr>
						<tr>
							<td>{{ capGen.layersBase }}</td>
							<td colspan="2">
								<div class="column gap">
									<select @input="layerBaseAdd($event.target.value)" :value="layerBaseAddInput">
										<option value="">- {{ capGen.button.add }} -</option>
										<template v-for="(l,id) in layersBaseIdMap">
											<option v-if="fieldAssign.layerBaseIdMapOption[id] === undefined" :value="id">{{ l.name }}</option>
										</template>
									</select>
									<table class="fullWidth">
										<draggable handle=".dragAnchor" group="layersBase" animation="100" itemKey="item => item" tag="tbody"
											v-model="fieldAssign.layerBaseIdsOrdered"
											:fallbackOnBody="true"
										>
											<template #item="{element,index}">
												<tr>
													<td class="minimum"><img class="dragAnchor" src="images/drag.png" /></td>
													<td>{{ layersBaseIdMap[element].name }}</td>
													<td class="minimum">
														<div class="row gap">
															<my-button
																@trigger="layerBaseToggleHidden(element)"
																:image="fieldAssign.layerBaseIdMapOption[element].hidden ? 'visible0.png' : 'visible1.png'"
															/>
															<my-button image="cancel.png"
																@trigger="layerBaseDelete(element)"
																:cancel="true"
															/>
														</div>
													</td>
												</tr>
											</template>
										</draggable>
									</table>
								</div>
							</td>
						</tr>
						<tr>
							<td>{{ capGen.layersData }}</td>
							<td colspan="2">
								<table>
									<thead>
										<tr>
											<th>{{ capGen.layer }}</th>
											<th>
												<div class="row gap centered">
													<span>{{ capGen.zoomMin }}</span>
													<my-button image="question.png" @trigger="showHelp(capApp.zoomMinHintData)" />
												</div>
											</th>
											<th>
												<div class="row gap centered">
													<span>{{ capGen.zoomMax }}</span>
													<my-button image="question.png" @trigger="showHelp(capApp.zoomMaxHintData)" />
												</div>
											</th>
										</tr>
									</thead>
									<tbody>
										<tr v-for="(l,i) in fieldOpen.layersData">
											<td>{{ getCaption('fieldMapLayerDataTitle',moduleIdOpen,l.id,l.captions,capGen.layer + ' ' + (i+1)) }}</td>
											<td>
												<div class="row gap centered">
													<input type="range"
														@input="layerDataSet(l.id,'zoomMin',parseInt($event.target.value,10))"
														:max="fieldAssign.zoomMax"
														:min="fieldAssign.zoomMin"
														:value="fieldAssign.layerDataIdMapOption[l.id]?.zoomMin ?? fieldAssign.zoomMin"
													/>
													<span>{{ fieldAssign.layerDataIdMapOption[l.id]?.zoomMin ?? fieldAssign.zoomMin }}</span>
												</div>
											</td>
											<td>
												<div class="row gap centered">
													<input type="range"
														@input="layerDataSet(l.id,'zoomMax',parseInt($event.target.value,10))"
														:max="fieldAssign.zoomMax"
														:min="fieldAssign.zoomMin"
														:value="fieldAssign.layerDataIdMapOption[l.id]?.zoomMax ?? fieldAssign.zoomMax"
													/>
													<span>{{ fieldAssign.layerDataIdMapOption[l.id]?.zoomMax ?? fieldAssign.zoomMax }}</span>
												</div>
											</td>
										</tr>
									</tbody>
								</table>
							</td>
						</tr>
					</tbody>
				</table>
			</div>
		</div>
	</div>`,
	props: {
		fieldOpen: { type: Object, required: true },
		layersBaseIdMap: { type: Object, required: true },
		moduleIdOpen: { type: String, required: true },
	},
	emits: ['close'],
	data() {
		return {
			// inputs
			fieldAssign: {},
			fieldAssignOrg: {},
			layerBaseAddInput: '',

			// states
			isReady: false,
		};
	},
	computed: {
		isChanged: s => !s.deepIsEqual(s.fieldAssign, s.fieldAssignOrg),
		isSaveAllowed: s => s.isReady && s.isChanged && s.fieldAssign.srid !== 0,

		// stores
		capApp: s => s.$store.getters.captions.admin.geoFieldAssign,
		capGen: s => s.$store.getters.captions.generic
	},
	mounted() {
		this.$store.commit('keyDownHandlerSleep');
		this.$store.commit('keyDownHandlerAdd', { fnc: this.set, key: 's', keyCtrl: true });
		this.$store.commit('keyDownHandlerAdd', { fnc: this.closeAsk, key: 'Escape' });

		this.get();
	},
	unmounted() {
		this.$store.commit('keyDownHandlerDel', this.set);
		this.$store.commit('keyDownHandlerDel', this.closeAsk);
		this.$store.commit('keyDownHandlerWake');
	},
	methods: {
		// external
		deepIsEqual,
		dialogCloseAsk,
		dialogDeleteAsk,
		getCaption,
		getTemplateGeoLayerBaseOption,
		getTemplateGeoLayerDataOption,

		// actions
		closeAsk() {
			this.dialogCloseAsk(this.close, this.isChanged);
		},
		close() {
			this.$emit('close');
		},
		showHelp(msg) {
			this.$store.commit('dialog', { captionBody: msg, captionTop: this.capGen.contextHelp });
		},

		// base layer actions
		layerBaseAdd(id) {
			if (id !== '') {
				this.fieldAssign.layerBaseIdMapOption[id] = this.getTemplateGeoLayerBaseOption(false);
				this.fieldAssign.layerBaseIdsOrdered.push(id);
				this.layerBaseAddInput = '';
			}
		},
		layerBaseDelete(id) {
			const pos = this.fieldAssign.layerBaseIdsOrdered.indexOf(id);
			if (pos !== -1)
				this.fieldAssign.layerBaseIdsOrdered.splice(pos, 1);

			delete this.fieldAssign.layerBaseIdMapOption[id];
		},
		layerBaseToggleHidden(id) {
			if (this.fieldAssign.layerBaseIdMapOption[id] !== undefined)
				this.fieldAssign.layerBaseIdMapOption[id].hidden =
					!this.fieldAssign.layerBaseIdMapOption[id].hidden;
		},

		// data layer actions
		layerDataSet(id, content, value) {
			if (this.fieldAssign.layerDataIdMapOption[id] === undefined)
				this.fieldAssign.layerDataIdMapOption[id] = this.getTemplateGeoLayerDataOption(this.fieldAssign.zoomMax, this.fieldAssign.zoomMin);

			this.fieldAssign.layerDataIdMapOption[id][content] = value;
		},

		// backend calls
		get() {
			ws.send('geoFieldAssign', 'get', this.fieldOpen.id, true).then(
				res => {
					this.fieldAssign = JSON.parse(JSON.stringify(res.payload));
					this.fieldAssignOrg = JSON.parse(JSON.stringify(res.payload));
					this.isReady = true;
				},
				this.$root.genericError
			);
		},
		set() {
			ws.send('geoFieldAssign', 'set', {
				fieldId: this.fieldOpen.id,
				fieldAssign: this.fieldAssign,
			}, true).then(this.close, this.$root.genericError);
		}
	}
};
