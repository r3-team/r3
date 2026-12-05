import { getItemTitleRelation } from '../shared/builder.js';

export default {
	name: 'my-builder-column-arguments-action',
	template: `<div class="column gap">
		<div class="class row gap" v-for="(a,i) in modelValue">

			<my-label :caption="'#' + String(i)" />
			<select v-model="a.joinIndexRecordId" :disabled="readonly">
				<option value="">-</option>
				<option v-for="j in joinsParent">
					{{ getItemTitleRelation(j.relationId,j.index) }}
				</option>
			</select>

			<my-button image="delete.png"
				@trigger="del(i)"
				:active="!readonly"
				:cancel="true"
			/>
		</div>
	</div>`,
	props: {
		joinsParent: { type: Array, required: true }, // joins of the parent (field) containing the column
		modelValue: { type: Array, required: true },
		readonly: { type: Boolean, required: true }
	},
	emits: ['update:modelValue'],
	computed: {
		// stores
		capGen: s => s.$store.getters.captions.generic
	},
	methods: {
		// externals
		getItemTitleRelation,

		// actions
		del(pos) {
			const v = JSON.parse(JSON.stringify(this.modelValue));
			v.splice(pos, 1);
			this.$emit('update:modelValue', v);
		}
	}
};
