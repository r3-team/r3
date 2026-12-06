import { getItemTitleRelation } from '../shared/builder.js';

export default {
	name: 'my-builder-column-arguments-action',
	template: `<div class="column gap">
		<div class="class row space-between">
			<my-button image="add.png"
				@trigger="add"
				:active="!readonly"
				:caption="title"
				:captionTitle="capGen.button.add"
				:naked="true"
			/>
			<my-button image="question.png"
				@trigger="showHelp"
			/>
		</div>
		<div class="class row gap" v-for="(a,i) in modelValue">

			<my-label :caption="'#' + String(i)" />
			<my-label :caption="capGen.recordId" :wrap="false" />
			<select
				@input="set(i,$event.target.value === '' ? null : parseInt($event.target.value,10))"
				:disabled="readonly"
				:value="String(a.joinIndexRecordId)"
			>
				<option value="">-</option>
				<option v-for="j in joinsParent" :value="j.index">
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
		readonly: { type: Boolean, required: true },
		title: { type: String, required: true }
	},
	emits: ['update:modelValue'],
	computed: {
		// stores
		capApp: s => s.$store.getters.captions.builder.form,
		capGen: s => s.$store.getters.captions.generic
	},
	methods: {
		// externals
		getItemTitleRelation,

		// actions
		add() {
			const v = JSON.parse(JSON.stringify(this.modelValue));
			v.push({ joinIndexRecordId: 0, });
			this.$emit('update:modelValue', v);
		},
		del(pos) {
			const v = JSON.parse(JSON.stringify(this.modelValue));
			v.splice(pos, 1);
			this.$emit('update:modelValue', v);
		},
		set(pos, val) {
			const v = JSON.parse(JSON.stringify(this.modelValue));
			v[pos].joinIndexRecordId = val;
			this.$emit('update:modelValue', v);
		},
		showHelp() {
			const list = `<ul><li>${this.capApp.columnArgsFunctionHintAction.join('</li><li>')}</li></ul>`;
			const msg = `<p>${this.capApp.columnArgsFunctionHint.join('</p><p>')}</p>${list}`;
			this.$store.commit('dialog', { captionBody: msg, captionTop: this.capGen.contextHelp });
		}
	}
};
