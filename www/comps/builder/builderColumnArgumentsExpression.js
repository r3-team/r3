import { getIndexAttributeIdsByJoins } from '../shared/attribute.js';
import { getCaptionByIndexAttributeId } from '../shared/query.js';

export default {
	name: 'my-builder-column-arguments-expression',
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
				v-if="isFunction"
				@trigger="showHelp"
			/>
		</div>
		<div class="class row gap" v-for="(a,i) in modelValue">

			<my-label :caption="'#' + String(i)" />
			<select
				@change="setIndexAttribute(i,$event.target.value)"
				:disabled="readonly"
				:value="a.attributeIndex+'_'+a.attributeId"
			>
				<option value="0_null">[{{ capGen.valueFixedText }}]</option>
				<option v-for="ia in indexAttributeIds" :value="ia">
					{{ getCaptionByIndexAttributeId(ia) }}
				</option>
			</select>

			<input class="short"
				v-if="a.attributeId === null"
				@input="setValue(i,$event.target.value)"
				:disabled="readonly"
				:placeholder="capGen.value"
				:value="a.value"
			/>
			<my-button image="delete.png"
				@trigger="del(i)"
				:active="!readonly"
				:cancel="true"
			/>
		</div>
	</div>`,
	props: {
		isFunction: { type: Boolean, required: false, default: false },
		joinsParent: { type: Array, required: true }, // joins of the parent (field) containing the column
		modelValue: { type: Array, required: true },
		readonly: { type: Boolean, required: true },
		title: { type: String, required: true }
	},
	emits: ['update:modelValue'],
	computed: {
		indexAttributeIds: s => s.getIndexAttributeIdsByJoins(s.joinsParent, [], ['files']),

		// stores
		capApp: s => s.$store.getters.captions.builder.form,
		capGen: s => s.$store.getters.captions.generic
	},
	methods: {
		// externals
		getCaptionByIndexAttributeId,
		getIndexAttributeIdsByJoins,

		// actions
		add() {
			const v = JSON.parse(JSON.stringify(this.modelValue));
			v.push({ attributeIndex: 0, attributeId: null, value: null });
			this.$emit('update:modelValue', v);
		},
		del(pos) {
			const v = JSON.parse(JSON.stringify(this.modelValue));
			v.splice(pos, 1);
			this.$emit('update:modelValue', v);
		},
		setIndexAttribute(pos, ia) {
			const v = JSON.parse(JSON.stringify(this.modelValue));
			const p = ia.split('_');
			if (p[1] === 'null') {
				v[pos].attributeId = null;
				v[pos].attributeIndex = 0;
			} else {
				v[pos].attributeId = p[1];
				v[pos].attributeIndex = parseInt(p[0], 10);
			}
			this.$emit('update:modelValue', v);
		},
		setValue(pos, input) {
			const v = JSON.parse(JSON.stringify(this.modelValue));
			v[pos].value = input === '' ? null : input;
			this.$emit('update:modelValue', v);
		},
		showHelp() {
			const list = `<ul><li>${this.capApp.columnArgsFunctionHintExpression.join('</li><li>')}</li></ul>`;
			const msg = `<p>${this.capApp.columnArgsFunctionHint.join('</p><p>')}</p>${list}`;
			this.$store.commit('dialog', { captionBody: msg, captionTop: this.capGen.contextHelp });
		}
	}
};
