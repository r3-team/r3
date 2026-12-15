import MyInputDecimal from '../inputDecimal.js';
import { dialogCloseAsk, dialogDeleteAsk } from '../shared/dialog.js';
import { deepIsEqual } from '../shared/generic.js';
import { getTemplateGeoFieldAssignLayerBaseOption } from '../shared/templates.js';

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
							<td>{{ capApp.zoom }}*</td>
							<td colspan="2"><my-input-decimal class="short" v-model="fieldAssign.zoom" :min="0" :allowNull="false" :lengthFract="1" /></td>
						</tr>
						<tr>
							<td>{{ capApp.zoomMin }}*</td>
							<td><my-input-decimal class="short" v-model="fieldAssign.zoomMin" :min="0" :allowNull="false" :lengthFract="1" /></td>
							<td><my-button image="question.png" @trigger="showHelp(capApp.zoomMinHint)" /></td>
						</tr>
						<tr>
							<td>{{ capApp.zoomMax }}*</td>
							<td><my-input-decimal class="short" v-model="fieldAssign.zoomMax" :min="0" :allowNull="false" :lengthFract="1" /></td>
							<td><my-button image="question.png" @trigger="showHelp(capApp.zoomMaxHint)" /></td>
						</tr>
						<tr>
							<td>{{ capApp.layerBaseIds }}</td>
							<td colspan="2">
								<div class="column gap">
									<div class="row gap centered" v-for="(opt,id) in fieldAssign.layerBaseIdMapOption">
										<span>{{ layersBaseIdMap[id].name }}</span>
										<my-button
											@trigger="layerBaseToggleHidden(id)"
											:image="fieldAssign.layerBaseIdMapOption[id].hidden ? 'visible0.png' : 'visible1.png'"
											:naked="true"
										/>
										<my-button image="cancel.png"
											@trigger="layerBaseDelete(id)"
											:naked="true"
										/>
									</div>
									<select @input="layerBaseAdd($event.target.value)" :value="layerBaseAddInput">
										<option value="">- {{ capGen.button.add }} -</option>
										<template v-for="(l,id) in layersBaseIdMap">
											<option v-if="fieldAssign.layerBaseIdMapOption[id] === undefined" :value="id">{{ l.name }}</option>
										</template>
									</select>
								</div>
							</td>
						</tr>
					</tbody>
				</table>
			</div>
		</div>
	</div>`,
	props: {
		fieldIdOpen: { type: String, required: true },
		layersBaseIdMap: { type: Object, required: true }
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
		getTemplateGeoFieldAssignLayerBaseOption,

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
			if (id === '')
				return;

			let posHighest = -1;
			for (const k in this.fieldAssign.layerBaseIdMapOption) {
				if (this.fieldAssign.layerBaseIdMapOption[k].position > posHighest)
					posHighest = this.fieldAssign.layerBaseIdMapOption.position;
			}
			this.fieldAssign.layerBaseIdMapOption[id] = this.getTemplateGeoFieldAssignLayerBaseOption(posHighest + 1);
			this.layerBaseAddInput = '';
		},
		layerBaseDelete(id) {
			delete this.fieldAssign.layerBaseIdMapOption[id];
		},
		layerBaseToggleHidden(id) {
			if (this.fieldAssign.layerBaseIdMapOption[id] !== undefined)
				this.fieldAssign.layerBaseIdMapOption[id].hidden =
					!this.fieldAssign.layerBaseIdMapOption[id].hidden;
		},

		// backend calls
		get() {
			ws.send('geoFieldAssign', 'get', this.fieldIdOpen, true).then(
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
				fieldId: this.fieldIdOpen,
				fieldAssign: this.fieldAssign,
			}, true).then(this.close, this.$root.genericError);
		}
	}
};
