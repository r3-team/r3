export default {
	name: 'my-admin-login-meta',
	template: `<table class="generic-table-vertical default-inputs noRowBorders admin-login-meta">
		<tbody>
			<tr>
				<td class="minimum">
					<div class="title-cell">
						<img src="images/edit.png" />
						<span>{{ capGen.name }}</span>
					</div>
				</td>
				<td>
					<table class="fullWidth">
						<tbody>
							<tr>
								<td>{{ capApp.nameFore }}</td>
								<td><input @input="set('nameFore',$event.target.value)" :disabled="readonly" :value="inputs.nameFore" /></td>
								<td>{{ capApp.nameSur }}</td>
								<td><input @input="set('nameSur',$event.target.value)" :disabled="readonly" :value="inputs.nameSur" /></td>
							</tr>
							<tr>
								<td>{{ capApp.nameMiddle }}</td>
								<td><input @input="set('nameMiddle',$event.target.value)" :disabled="readonly" :value="inputs.nameMiddle" /></td>
								<td class="minimum">{{ capApp.nameDisplay }}</td>
								<td><input @input="set('nameDisplay',$event.target.value)" :disabled="readonly" :value="inputs.nameDisplay" /></td>
							</tr>
							<tr>
								<td>{{ capApp.nameInitials }}</td>
								<td><input @input="set('nameInitials',$event.target.value)" :disabled="readonly" :value="inputs.nameInitials" /></td>
								<td class="minimum">{{ capApp.gender }}</td>
								<td><input @input="set('gender',$event.target.value)" :disabled="readonly" :value="inputs.gender" /></td>
							</tr>
						</tbody>
					</table>
				</td>
			</tr>
			<tr>
				<td class="minimum">
					<div class="title-cell">
						<img src="images/mail2.png" />
						<span>{{ capApp.email }}</span>
					</div>
				</td>
				<td>
					<div class="column gap">
						<input class="dynamic"
							@input="set('email',$event.target.value)"
							@keyup="$emit('input-in-unique-field','email',inputs.email)"
							:disabled="readonly"
							:value="inputs.email"
						/>
						<div v-if="notUniqueEmail && inputs.email !== ''" class="message error">
							{{ capApp.dialog.notUniqueEmail }}
						</div>
					</div>
				</td>
			</tr>
			<tr>
				<td class="minimum">
					<div class="title-cell">
						<img src="images/building1.png" />
						<span>{{ capApp.organization }}</span>
					</div>
				</td>
				<td><input class="dynamic" @input="set('organization',$event.target.value)" :disabled="readonly" :value="inputs.organization" /></td>
			</tr>
			<tr>
				<td class="minimum">
					<div class="title-cell">
						<img src="images/building2.png" />
						<span>{{ capApp.location }}</span>
					</div>
				</td>
				<td><input class="dynamic" @input="set('location',$event.target.value)" :disabled="readonly" :value="inputs.location" /></td>
			</tr>
			<tr>
				<td class="minimum">
					<div class="title-cell">
						<img src="images/department.png" />
						<span>{{ capApp.department }}</span>
					</div>
				</td>
				<td><input class="dynamic" @input="set('department',$event.target.value)" :disabled="readonly" :value="inputs.department" /></td>
			</tr>
			<tr>
				<td class="minimum">
					<div class="title-cell">
						<img src="images/hierarchy2.png" />
						<span>{{ capApp.division }}</span>
					</div>
				</td>
				<td><input class="dynamic" @input="set('division',$event.target.value)" :disabled="readonly" :value="inputs.division" /></td>
			</tr>
			<tr>
				<td class="minimum">
					<div class="title-cell">
						<img src="images/personSuitcase.png" />
						<span>{{ capApp.employment }}</span>
					</div>
				</td>
				<td>
					<table class="fullWidth">
						<tbody>
							<tr>
								<td>{{ capApp.employeeNumber }}</td>
								<td><input @input="set('employeeNumber',$event.target.value)" :disabled="readonly" :value="inputs.employeeNumber" /></td>
								<td>{{ capApp.employeePosition }}</td>
								<td><input @input="set('employeePosition',$event.target.value)" :disabled="readonly" :value="inputs.employeePosition" /></td>
							</tr>
							<tr>
								<td>{{ capApp.employeeTitle }}</td>
								<td colspan="3"><input class="dynamic" @input="set('employeeTitle',$event.target.value)" :disabled="readonly" :value="inputs.employeeTitle" /></td>
							</tr>
						</tbody>
					</table>
				</td>
			</tr>
			<tr>
				<td class="minimum">
					<div class="title-cell">
						<img src="images/phone.png" />
						<span>{{ capApp.phone }}</span>
					</div>
				</td>
				<td>
					<table class="fullWidth">
						<tbody>
							<tr>
								<td class="minimum">{{ capApp.phoneMobile }}</td>
								<td><input class="dynamic" @input="set('phoneMobile',$event.target.value)" :disabled="readonly" :value="inputs.phoneMobile" /></td>
							</tr>
							<tr>
								<td class="minimum">{{ capApp.phoneLandline }}</td>
								<td><input class="dynamic" @input="set('phoneLandline',$event.target.value)" :disabled="readonly" :value="inputs.phoneLandline" /></td>
							</tr>
							<tr>
								<td class="minimum">{{ capApp.phoneFax }}</td>
								<td><input class="dynamic" @input="set('phoneFax',$event.target.value)" :disabled="readonly" :value="inputs.phoneFax" /></td>
							</tr>
						</tbody>
					</table>
				</td>
			</tr>
			<tr>
				<td class="minimum">
					<div class="title-cell">
						<img src="images/text_lines.png" />
						<span>{{ capApp.notes }}</span>
					</div>
				</td>
				<td>
					<input class="dynamic"
						v-if="isMapper"
						@input="set('notes',$event.target.value)"
						:disabled="readonly"
						:value="inputs.notes"
					/>
					<textarea class="dynamic"
						v-if="!isMapper"
						@input="set('notes',$event.target.value)"
						:disabled="readonly"
						:value="inputs.notes"
					></textarea>
				</td>
			</tr>
			<tr>
				<td class="minimum">
					<div class="title-cell">
						<my-button
							@trigger="showCustom = !showCustom"
							:caption="capApp.custom"
							:image="showCustom ? 'triangleDown.png' : 'triangleRight.png'"
							:naked="true"
						/>
					</div>
				</td>
				<td>
					<table class="fullWidth" v-if="showCustom">
						<tbody>
							<tr>
								<td>{{ capApp.text }} 1</td>
								<td><input @input="set('text1',$event.target.value)" :disabled="readonly" :value="inputs.text1" /></td>
								<td>{{ capApp.text }} 6</td>
								<td><input @input="set('text6',$event.target.value)" :disabled="readonly" :value="inputs.text6" /></td>
							</tr>
							<tr>
								<td>{{ capApp.text }} 2</td>
								<td><input @input="set('text2',$event.target.value)" :disabled="readonly" :value="inputs.text2" /></td>
								<td>{{ capApp.text }} 7</td>
								<td><input @input="set('text7',$event.target.value)" :disabled="readonly" :value="inputs.text7" /></td>
							</tr>
							<tr>
								<td>{{ capApp.text }} 3</td>
								<td><input @input="set('text3',$event.target.value)" :disabled="readonly" :value="inputs.text3" /></td>
								<td>{{ capApp.text }} 8</td>
								<td><input @input="set('text8',$event.target.value)" :disabled="readonly" :value="inputs.text8" /></td>
							</tr>
							<tr>
								<td>{{ capApp.text }} 4</td>
								<td><input @input="set('text4',$event.target.value)" :disabled="readonly" :value="inputs.text4" /></td>
								<td>{{ capApp.text }} 9</td>
								<td><input @input="set('text9',$event.target.value)" :disabled="readonly" :value="inputs.text9" /></td>
							</tr>
							<tr>
								<td>{{ capApp.text }} 5</td>
								<td><input @input="set('text5',$event.target.value)" :disabled="readonly" :value="inputs.text5" /></td>
								<td>{{ capApp.text }} 10</td>
								<td><input @input="set('text10',$event.target.value)" :disabled="readonly" :value="inputs.text10" /></td>
							</tr>
						</tbody>
					</table>
				</td>
			</tr>
		</tbody>
	</table>`,
	props: {
		isMapper: { type: Boolean, required: false, default: false },
		modelValue: { type: Object, required: true },
		notUniqueEmail: { type: Boolean, required: false, default: false },
		readonly: { type: Boolean, required: true }
	},
	emits: ['input-in-unique-field', 'update:modelValue'],
	data() {
		return {
			inputKeys: [
				'department', 'division', 'email', 'employeeNumber', 'employeePosition', 'employeeTitle',
				'gender', 'location', 'nameDisplay', 'nameFore', 'nameInitials', 'nameMiddle', 'nameSur',
				'notes', 'organization', 'phoneFax', 'phoneLandline', 'phoneMobile',
				'text1', 'text2', 'text3', 'text4', 'text5', 'text6', 'text7', 'text8', 'text9', 'text10'
			],
			showCustom: false
		};
	},
	computed: {
		inputs: {
			get() {
				const obj = {};
				for (const k of this.inputKeys) {
					obj[k] = this.modelValue[k] !== undefined ? this.modelValue[k] : '';
				}
				return obj;
			}
		},

		// stores
		capApp: s => s.$store.getters.captions.admin.loginMeta,
		capGen: s => s.$store.getters.captions.generic
	},
	methods: {
		set(name, value) {
			const v = JSON.parse(JSON.stringify(this.inputs));
			v[name] = value;
			this.$emit('update:modelValue', v);
		}
	}
};
