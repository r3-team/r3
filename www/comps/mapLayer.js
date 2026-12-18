import { getCaption } from './shared/language.js';

export default {
	name: 'my-map-layer',
	template: `<div class="my-map-action-set" :class="{ active:isSelected && !isHidden }">
		<my-button
			@trigger="$emit('layerChangeEdit')"
			:active="!isReadonly && !isHidden"
			:caption
			:image="isReadonly ? '' : (isSelected && !isHidden ? 'radio1.png' : 'radio0.png')"
			:naked="true"
		/>
		<my-button
			v-if="!isHiddenByZoom"
			@trigger="$emit('layerChangeHidden',!isHiddenByOption)"
			:captionTitle="capApp.layerToggle"
			:image="isHiddenByOption ? 'visible0.png' : 'visible1.png'"
			:naked="true"
		/>
		<my-button image="searchExclamation.png"
			v-if="isHiddenByZoom"
			@trigger="showHelp(msgBadZoom)"
			:captionTitle="msgBadZoom"
			:naked="true"
		/>
	</div>`,
	props: {
		isHiddenByOption: { type: Boolean, required: true },
		isHiddenByZoom: { type: Boolean, required: true },
		isSelected: { type: Boolean, required: true },
		layer: { type: Object, required: true },
		layerIndex: { type: Number, required: true },
		layerOptions: { type: [Object, null], required: false, default: null },
		moduleId: { type: String, required: true },
	},
	emits: ['layerChangeEdit', 'layerChangeHidden'],
	computed: {
		msgBadZoom: s => {
			return s.layerOptions === null ? '' : s.capApp.message.layerDataHiddenForZoom
				.replace('{MAX}', s.layerOptions.zoomMax)
				.replace('{MIN}', s.layerOptions.zoomMin);
		},

		// simple
		caption: s => s.getCaption('fieldMapLayerDataTitle', s.moduleId, s.layer.id, s.layer.captions, `${s.capGen.layer} ${s.layerIndex + 1}`),
		isHidden: s => s.isHiddenByOption || s.isHiddenByZoom,
		isReadonly: s => s.layer.readonly,

		// stores
		capApp: s => s.$store.getters.captions.map,
		capGen: s => s.$store.getters.captions.generic,
	},
	methods: {
		// external
		getCaption,

		// actions
		showHelp(msg) {
			this.$store.commit('dialog', { captionBody: msg, captionTop: this.capGen.contextHelp });
		},
	}
};
