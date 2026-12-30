import MyAdminGeoFieldsAssign from './adminGeoFieldsAssign.js';
import MyAdminGeoLayersBase from './adminGeoLayersBase.js';

export default {
	name: 'my-admin-geo',
	components: { MyAdminGeoFieldsAssign, MyAdminGeoLayersBase },
	template: `<div class="contentBox scroll admin-geo grow">
		<my-tabs
			v-model="tabTarget"
			:entries="['layers','fields']"
			:entriesIcon="['images/database.png','images/fileText.png']"
			:entriesText="[capGen.layersBase,capApp.fieldsAssign]"
		/>
		<my-admin-geo-layers-base   v-if="tabTarget === 'layers'" />
		<my-admin-geo-fields-assign v-if="tabTarget === 'fields'" />
	</div>`,
	props: {
		menuTitle: { type: String, required: true },
	},
	data() {
		return {
			tabTarget: 'layers',
		};
	},
	mounted() {
		this.$store.commit('pageTitle', this.menuTitle);
	},
	computed: {
		// stores
		capApp: s => s.$store.getters.captions.admin.geo,
		capGen: s => s.$store.getters.captions.generic
	}
};
