import { getDependentModules } from '../shared/builder.js';

export default {
	name: 'my-builder-js-function-input',
	components: {},
	template: `<select
		@input="$emit('update:modelValue', $event.target.value === '' ? null : $event.target.value)"
		:disabled="readonly"
		:value="modelValue === null ? '' : modelValue"
	>
		<option value="">-</option>
		<option v-for="fnc in module.jsFunctions.filter(v => v.formId === formId)" :value="fnc.id">
			{{ fnc.name }}
		</option>
		<option v-for="fnc in module.jsFunctions.filter(v => v.formId === null)" :value="fnc.id">
			{{ '[' + capGen.global + '] ' + fnc.name }}
		</option>
		<optgroup
			v-for="mod in getDependentModules(module).filter(v => v.id !== module.id && v.jsFunctions.length !== 0)"
			:label="mod.name"
		>
			<option v-for="fnc in mod.jsFunctions.filter(v => v.formId === null)" :value="fnc.id">
				{{ '[' + capGen.global + '] ' + fnc.name }}
			</option>
		</optgroup>
	</select>`,
	props: {
		formId: { type: String, required: true },
		modelValue: { type: [String, null], required: true },
		module: { type: Object, required: true },
		readonly: { type: Boolean, required: false, default: false }
	},
	emits: ['update:modelValue'],
	computed: {
		// stores
		capGen: s => s.$store.getters.captions.generic
	},
	methods: {
		// externals
		getDependentModules
	}
};
