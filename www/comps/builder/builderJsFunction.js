import MyInputCode from '../inputCode.js';
import { getAttributeIcon, isAttributeFiles } from '../shared/attribute.js';
import {
	getDependentModules, getFormEntityMapRef, getFunctionHelp,
	getItemTitle, getItemTitlePath, getValidDbCharsForRx
} from '../shared/builder.js';
import { dialogDeleteAsk } from '../shared/dialog.js';
import { getFieldIcon, getFieldTitle } from '../shared/field.js';
import { getFieldMap } from '../shared/form.js';
import { copyValueDialog, deepIsEqual } from '../shared/generic.js';
import { getHasAnyReferences } from '../shared/schemaLookup.js';

import MyBuilderCaption from './builderCaption.js';
import MyBuilderQuery from './builderQuery.js';
import MyBuilderSchemaLookup from './builderSchemaLookup.js';
import MyBuilderTagInput from './builderTagInput.js';

export default {
	name: 'my-builder-js-function',
	components: {
		MyBuilderCaption, MyBuilderQuery, MyBuilderSchemaLookup,
		MyBuilderTagInput, MyInputCode
	},
	template: `<div class="builder-function" v-if="fnc !== false">
		<div class="contentBox grow">
			<div class="top">
				<div class="area nowrap">
					<img class="icon" src="images/codeScreen.png" />
					<h1 class="title">{{ capApp.titleJsOne.replace('{NAME}',fnc.name) }}</h1>
				</div>
				<div class="area">
					<my-builder-caption
						v-model="fnc.captions.jsFunctionTitle"
						:contentName="capGen.title"
						:language="builderLanguage"
						:longInput="true"
					/>
				</div>
				<div class="area">
					<my-button
						@trigger="showSidebar = !showSidebar"
						:image="showSidebar ? 'toggleRight.png' : 'toggleLeft.png'"
					/>
				</div>
			</div>
			<div class="top lower">
				<div class="area nowrap">
					<my-button image="save.png"
						@trigger="set"
						:active="isChanged && !readonly"
						:caption="capGen.button.save"
					/>
					<my-button image="refresh.png"
						@trigger="reset(true)"
						:active="isChanged"
						:caption="capGen.button.refresh"
					/>
					<my-button
						@trigger="showPreview = !showPreview"
						:caption="capGen.preview"
						:image="showPreview ? 'checkbox1.png' : 'checkbox0.png'"
					/>
				</div>
				<div class="area nowrap">
					<my-button image="visible1.png"
						@trigger="copyValueDialog(fnc.name,id,id)"
						:caption="capGen.id"
					/>
					<my-button image="builderLookup.png"
						@trigger="showLookup = true"
						:caption="capGen.references"
					/>
					<my-button image="delete.png"
						@trigger="delCheck"
						:active="!readonly"
						:cancel="true"
						:caption="capGen.button.delete"
						:captionTitle="capGen.button.delete"
					/>
				</div>
			</div>

			<div class="content no-padding function-details">
				<my-input-code singleLanguage="javascript"
					v-model="fncBody"
					@textInserted="entityId = null"
					:allowNull="false"
					:modelValuePreview="!showPreview ? '' : preview"
					:textInsertOnClick="insertEntity"
					:readonly="readonly || showPreview"
				/>
			</div>
		</div>

		<div class="contentBox builder-sidebar right" v-if="showSidebar">
			<div class="top lower">
				<div class="area nowrap">
					<h1 class="title">{{ capGen.settings }}</h1>
				</div>
			</div>

			<my-tabs
				v-model="tabTarget"
				:entries="['content','properties']"
				:entriesIcon="['images/database.png','images/edit.png']"
				:entriesText="[capGen.placeholders,capGen.properties]"
			/>

			<div class="content default-inputs" :class="{ 'no-padding':tabTarget !== 'content' }">

				<template v-if="tabTarget === 'content'">
					<div class="message" v-html="capApp.entityInput"></div>

					<template v-if="form !== false">
						<div class="row gap centered">
							<router-link :to="'/builder/form/'+form.id">
								<my-button image="open.png"
									:caption="capGen.form + ': ' + form.name"
									:captionTitle="capGen.button.open"
									:naked="true"
								/>
							</router-link>
						</div>

						<div class="placeholders" v-if="form.query !== null">
							<my-builder-query
								:allowChoices="false"
								:allowFixedLimit="false"
								:allowFilters="false"
								:allowJoinEdit="false"
								:builderLanguage
								:modelValue="form.query"
								:moduleId="form.moduleId"
								:readonly
							/>
						</div>

						<!-- current form fields -->
						<div class="entities-title">
							<my-button
								@trigger="showHolderFields = !showHolderFields"
								:caption="capApp.placeholdersFormFields"
								:images="[showHolderFields ? 'triangleDown.png' : 'triangleRight.png','fileText.png']"
								:large="true"
								:naked="true"
							/>
							<div class="row centered gap">
								<template v-if="showHolderFields">
									<my-button
										@trigger="holderFieldOnlyData = !holderFieldOnlyData"
										:caption="capApp.fieldsOnlyData"
										:image="holderFieldOnlyData ? 'checkbox1.png' : 'checkbox0.png'"
										:naked="true"
									/>
									<input class="short" v-model="holderFieldFilter" :placeholder="capGen.threeDots" :title="capGen.button.filter" />
								</template>
							</div>
						</div>
						<div class="entities" v-if="showHolderFields">
							<div class="entity" v-for="field in fieldsSorted.filter(v => holderFieldFilter === '' || v.name.toLowerCase().includes(holderFieldFilter.toLowerCase())).filter(v => !holderFieldOnlyData || v.isData)">
								<div class="entity-title">
									<my-button
										@trigger="toggleFieldShow(field.id)"
										:images="[holderFieldIdsOpen.includes(field.id) ? 'triangleDown.png' : 'triangleRight.png',field.icon]"
										:naked="true"
										:caption="field.name"
									/>
								</div>
								<div class="entity-children" v-if="holderFieldIdsOpen.includes(field.id)">
									<template v-if="field.isData">
										<my-button
											@trigger="selectEntity('field_value_get',field.id)"
											:caption="capGen.button.valueRead"
											:image="radioIcon('field_value_get',field.id)"
											:naked="true"
										/>
										<my-button
											v-if="field.isDataFile"
											@trigger="selectEntity('field_value_get_file_links',field.id)"
											:caption="capApp.option.fieldGetFileLinks"
											:captionTitle="capApp.option.fieldGetFileLinksHint"
											:image="radioIcon('field_value_get_file_links',field.id)"
											:naked="true"
										/>
										<my-button
											@trigger="selectEntity('field_value_set',field.id)"
											:caption="capGen.button.valueWrite"
											:image="radioIcon('field_value_set',field.id)"
											:naked="true"
										/>
										<my-button
											@trigger="selectEntity('field_value_get_changed',field.id)"
											:caption="capApp.option.fieldGetValueChanged"
											:image="radioIcon('field_value_get_changed',field.id)"
											:naked="true"
										/>
									</template>
									<template v-if="field.isData || field.isVariable">
										<my-button
											@trigger="selectEntity('field_caption_set',field.id)"
											:caption="capApp.option.fieldSetCaption"
											:image="radioIcon('field_caption_set',field.id)"
											:naked="true"
										/>
										<my-button
											@trigger="selectEntity('field_error_set',field.id)"
											:caption="capApp.option.fieldSetError"
											:image="radioIcon('field_error_set',field.id)"
											:naked="true"
										/>
										<my-button
											@trigger="selectEntity('field_focus_set',field.id)"
											:caption="capApp.option.fieldSetFocus"
											:image="radioIcon('field_focus_set',field.id)"
											:naked="true"
										/>
									</template>
									<my-button
										v-if="field.isChart"
										@trigger="selectEntity('field_chart_set',field.id)"
										:caption="capApp.option.fieldSetChart"
										:image="radioIcon('field_chart_set',field.id)"
										:naked="true"
									/>
									<my-button
										v-if="field.isMap"
										@trigger="selectEntity('field_map_coords_set',field.id)"
										:caption="capApp.option.fieldSetMapCoords"
										:image="radioIcon('field_map_coords_set',field.id)"
										:naked="true"
									/>
									<my-button
										@trigger="selectEntity('field_order_set',field.id)"
										:caption="capApp.option.fieldSetOrder"
										:image="radioIcon('field_order_set',field.id)"
										:naked="true"
									/>
									<my-button
										@trigger="selectEntity('field_id_get',field.id)"
										:caption="capApp.option.fieldGetId"
										:image="radioIcon('field_id_get',field.id)"
										:naked="true"
									/>
								</div>
							</div>
						</div>
					</template>

					<!-- collection input -->
					<div class="entities-title">
						<my-button
							@trigger="showHolderCollection = !showHolderCollection"
							:caption="capApp.placeholdersCollections"
							:images="[showHolderCollection ? 'triangleDown.png' : 'triangleRight.png','tray.png']"
							:large="true"
							:naked="true"
						/>
						<div class="row centered gap">
							<template v-if="showHolderCollection">
								<input class="short" v-model="holderCollectionFilter" :placeholder="capGen.threeDots" :title="capGen.button.filter" />
								<select class="dynamic" v-model="holderCollectionModuleId">
									<option v-for="m in getDependentModules(module).filter(v => v.id === module.id || v.collections.length !== 0)" :value="m.id">{{ m.name }}</option>
								</select>
							</template>
						</div>
					</div>
					<div class="entities" v-if="showHolderCollection">
						<div class="entity" v-for="c in moduleIdMap[holderCollectionModuleId].collections.filter(v => holderCollectionFilter === '' || v.name.toLowerCase().includes(holderCollectionFilter.toLowerCase()))">
							<div class="entity-title">
								<my-button
									@trigger="toggleCollectionShow(c.id)"
									:image="holderCollectionIdsOpen.includes(c.id) ? 'triangleDown.png' : 'triangleRight.png'"
									:naked="true"
									:caption="c.name"
									:captionTitle="c.name"
								/>
								<router-link :key="c.id" :to="'/builder/collection/'+c.id">
									<my-button image="open.png" :captionTitle="capGen.button.open" :naked="true" />
								</router-link>
							</div>
							<div class="entity-children" v-if="holderCollectionIdsOpen.includes(c.id)">
								<div class="entity-title">
									<my-button
										@trigger="selectEntity('collection_read',c.id)"
										:caption="capGen.button.read"
										:image="radioIcon('collection_read',c.id)"
										:naked="true"
									/>
									<my-button
										@trigger="selectEntity('collection_update',c.id)"
										:caption="capGen.button.update"
										:image="radioIcon('collection_update',c.id)"
										:naked="true"
									/>
								</div>
							</div>
						</div>
					</div>

					<!-- presets -->
					<div class="entities-title">
						<my-button
							@trigger="showHolderPreset = !showHolderPreset"
							:caption="capApp.placeholderPresets"
							:images="[showHolderPreset ? 'triangleDown.png' : 'triangleRight.png','databaseCircle.png']"
							:large="true"
							:naked="true"
						/>
						<div class="row centered gap">
							<template v-if="showHolderPreset">
								<input class="short" v-model="holderPresetFilter" :placeholder="capGen.threeDots" :title="capGen.button.filter" />
								<select class="dynamic" v-model="holderPresetModuleId">
									<option v-for="m in modulesData" :value="m.id">{{ m.name }}</option>
								</select>
							</template>
						</div>
					</div>
					<div class="entities" v-if="showHolderPreset">
						<template v-for="mod in modulesData.filter(v => holderPresetModuleId === null || holderPresetModuleId === v.id)">
							<div class="entity" v-for="rel in mod.relations.filter(v => v.presets.length !== 0 && (holderPresetFilter === '' || v.name.toLowerCase().includes(holderPresetFilter.toLowerCase())))">
								<div class="entity-title">
									<div class="row gap centered grow">
										<my-button
											@trigger="toggleRelationShow(rel.id)"
											:image="holderRelationIdsOpen.includes(rel.id) ? 'triangleDown.png' : 'triangleRight.png'"
											:naked="true"
											:caption="rel.name"
										/>
									</div>
									<router-link :key="rel.id" :to="'/builder/relation/'+rel.id">
										<my-button image="open.png" :captionTitle="capGen.button.open" :naked="true" />
									</router-link>
								</div>
								<div class="entity-children" v-if="holderRelationIdsOpen.includes(rel.id)">
									<div class="entity-title" v-for="prs in rel.presets">
										<my-button
											@trigger="selectEntity('preset',prs.id)"
											:caption="prs.name"
											:image="radioIcon('preset',prs.id)"
											:images="[prs.protected ? 'lock.png' : 'lockOpen.png']"
											:naked="true"
										/>
									</div>
								</div>
							</div>
						</template>
					</div>

					<!-- frontend functions -->
					<div class="entities-title">
						<my-button
							@trigger="showHolderFncFrontend = !showHolderFncFrontend"
							:caption="capApp.placeholderFncFrontend"
							:images="[showHolderFncFrontend ? 'triangleDown.png' : 'triangleRight.png','codeScreen.png']"
							:large="true"
							:naked="true"
						/>
						<div class="row centered gap">
							<template v-if="showHolderFncFrontend">
								<input class="short" v-model="holderFncFrontendFilter" :placeholder="capGen.threeDots" :title="capGen.button.filter" />
								<select class="dynamic" v-model="holderFncFrontendModuleId">
									<option v-for="m in modulesFncFrontend" :value="m.id">{{ m.name }}</option>
								</select>
							</template>
						</div>
					</div>
					<div class="entities" v-if="showHolderFncFrontend">
						<div class="entity" v-for="f in jsFunctionsSorted.filter(v => holderFncFrontendFilter === '' || v.name.toLowerCase().includes(holderFncFrontendFilter.toLowerCase()))">
							<div class="entity-title">
								<my-button
									@trigger="selectEntity('jsFunction',f.id)"
									:adjusts="true"
									:caption="f.formId === null ? '[' + capGen.global + '] ' + f.name : f.name"
									:captionTitle="f.name"
									:image="radioIcon('jsFunction',f.id)"
									:naked="true"
								/>
								<div class="row gap centered">
									<my-button image="question.png"
										@trigger="showHelp(f.name+'()',getFunctionHelp('js',f,builderLanguage))"
										:active="getFunctionHelp('js',f,builderLanguage) !== ''"
										:captionTitle="capGen.help"
										:naked="true"
									/>
									<router-link :key="f.id" :to="'/builder/js-function/'+f.id">
										<my-button image="open.png" :captionTitle="capGen.button.open" :naked="true" />
									</router-link>
								</div>
							</div>
						</div>
					</div>

					<!-- backend functions -->
					<div class="entities-title">
						<my-button
							@trigger="showHolderFncBackend = !showHolderFncBackend"
							:caption="capApp.placeholderFncBackend"
							:images="[showHolderFncBackend ? 'triangleDown.png' : 'triangleRight.png','codeDatabase.png']"
							:large="true"
							:naked="true"
						/>
						<div class="row centered gap">
							<template v-if="showHolderFncBackend">
								<input class="short" v-model="holderFncBackendFilter" :placeholder="capGen.threeDots" :title="capGen.button.filter" />
								<select class="dynamic" v-model="holderFncBackendModuleId">
									<option v-for="m in modulesFncBackend" :value="m.id">{{ m.name }}</option>
								</select>
							</template>
						</div>
					</div>
					<div class="entities" v-if="showHolderFncBackend">
						<div class="entity" v-for="f in moduleIdMap[holderFncBackendModuleId].pgFunctions.filter(v => v.isFrontendExec && (holderFncBackendFilter === '' || v.name.toLowerCase().includes(holderFncBackendFilter.toLowerCase())))">
							<div class="entity-title">
								<my-button
									@trigger="selectEntity('pgFunction',f.id)"
									:adjusts="true"
									:caption="f.name"
									:captionTitle="f.name"
									:image="radioIcon('pgFunction',f.id)"
									:naked="true"
								/>
								<div class="row gap centered">
									<my-button image="question.png"
										@trigger="showHelp(f.name+'()',getFunctionHelp('pg',f,builderLanguage))"
										:active="getFunctionHelp('pg',f,builderLanguage) !== ''"
										:captionTitle="capGen.help"
										:naked="true"
									/>
									<router-link :key="f.id" :to="'/builder/pg-function/'+f.id">
										<my-button image="open.png" :captionTitle="capGen.button.open" :naked="true" />
									</router-link>
								</div>
							</div>
						</div>
					</div>

					<!-- instance functions -->
					<div class="entities-title">
						<my-button
							@trigger="showHolderFncInstance = !showHolderFncInstance"
							:caption="capApp.placeholderFncInstance"
							:images="[showHolderFncInstance ? 'triangleDown.png' : 'triangleRight.png','server.png']"
							:large="true"
							:naked="true"
						/>
					</div>
					<div class="entities" v-if="showHolderFncInstance">
						<div class="entity" v-for="f in appFunctions.filter(v => !fnc.isClientEventExec || appFunctionsClientEvent.includes(v))">
							<div class="entity-title">
								<my-button
									@trigger="selectEntity('appFunction',f)"
									:adjusts="true"
									:caption="f"
									:captionTitle="f"
									:image="radioIcon('appFunction',f)"
									:naked="true"
								/>
								<my-button image="question.png"
									@trigger="showHelp(f+'()',capApp.helpJs[f],capApp.helpJsArgs[f])"
									:captionTitle="capGen.help"
									:naked="true"
								/>
							</div>
						</div>
					</div>

					<!-- variable input -->
					<div class="entities-title">
						<my-button
							@trigger="showHolderVariable = !showHolderVariable"
							:caption="capApp.placeholdersVariables"
							:images="[showHolderVariable ? 'triangleDown.png' : 'triangleRight.png','variable.png']"
							:large="true"
							:naked="true"
						/>
						<div class="row centered gap">
							<template v-if="showHolderVariable">
								<input class="short" v-model="holderVariableFilter" :placeholder="capGen.threeDots" :title="capGen.button.filter" />
							</template>
						</div>
					</div>
					<div class="entities" v-if="showHolderVariable">
						<div class="entity" v-for="v in variablesSorted.filter(v => holderVariableFilter === '' || v.name.toLowerCase().includes(holderVariableFilter.toLowerCase()))">
							<div class="entity-title">
								<my-button
									@trigger="toggleVariableShow(v.id)"
									:images="[holderVariableIdsOpen.includes(v.id) ? 'triangleDown.png' : 'triangleRight.png',v.icon]"
									:naked="true"
									:caption="v.formId === null ? '[' + capGen.global + '] ' + v.name : v.name"
									:captionTitle="v.comment === null ? v.name : v.name + ', ' + v.comment"
								/>
								<router-link :key="v.id" :to="'/builder/variables/'+module.id+'?variableIdEdit='+v.id">
									<my-button image="open.png" :captionTitle="capGen.button.open" :naked="true" />
								</router-link>
							</div>
							<div class="entity-children" v-if="holderVariableIdsOpen.includes(v.id)">
								<div class="entity-title">
									<my-button
										@trigger="selectEntity('variable_get',v.id)"
										:caption="capGen.button.valueRead"
										:image="radioIcon('variable_get',v.id)"
										:naked="true"
									/>
									<my-button
										@trigger="selectEntity('variable_set',v.id)"
										:caption="capGen.button.valueWrite"
										:image="radioIcon('variable_set',v.id)"
										:naked="true"
									/>
								</div>
							</div>
						</div>
					</div>
				</template>

				<template v-if="tabTarget === 'properties'">
					<table class="generic-table-vertical">
						<tbody>
							<tr>
								<td>{{ capGen.name }}</td>
								<td><input v-model="fnc.name" :disabled="readonly" /></td>
							</tr>
							<tr>
								<td>{{ capGen.title }}</td>
								<td>
									<my-builder-caption
										v-model="fnc.captions.jsFunctionTitle"
										:language="builderLanguage"
										:readonly
									/>
								</td>
							</tr>
							<tr>
								<td>{{ capGen.description }}</td>
								<td>
									<my-builder-caption
										v-model="fnc.captions.jsFunctionDesc"
										:language="builderLanguage"
										:multiLine="true"
										:readonly
									/>
								</td>
							</tr>
							<tr>
								<td>{{ capApp.codeArgs }}</td>
								<td>
									<textarea
										v-model="fnc.codeArgs"
										:disabled="readonly"
										:placeholder="capApp.codeArgsHintJs"
									></textarea>
								</td>
							</tr>
							<tr>
								<td>{{ capApp.codeReturns }}</td>
								<td>
									<input
										v-model="fnc.codeReturns"
										:disabled="readonly"
										:placeholder="capApp.codeReturnsHintJs"
									/>
								</td>
							</tr>
							<tr v-if="fnc.formId === null">
								<td>{{ capGen.clientEvent }}</td>
								<td><my-bool v-model="fnc.isClientEventExec" :readonly /></td>
							</tr>
							<tr v-if="fnc.formId !== null">
								<td>{{ capApp.form }}</td>
								<td>
									<div class="row centered gap">
										<select v-model="fnc.formId" disabled>
											<option :value="null">-</option>
											<option v-for="f in moduleIdMap[fnc.moduleId].forms" :value="f.id">
												{{ f.name }}
											</option>
										</select>
										<my-button image="open.png"
											@trigger="openForm"
											:active="fnc.formId !== null"
										/>
									</div>
								</td>
							</tr>
							<tr>
								<td>{{ capGen.tags }}</td>
								<td colspan="2">
									<my-builder-tag-input v-model="fnc.tagIds" :module :readonly />
								</td>
							</tr>
						</tbody>
					</table>
				</template>
			</div>
		</div>

		<!-- schema lookup dialog -->
		<my-builder-schema-lookup entity="jsFunction"
			v-if="showLookup"
			@close="showLookup = false"
			:entityId="id"
			:module
			:warningMsg="hasReferences ? capGen.dialog.referencesBlockDeletion : null"
		/>
	</div>`,
	props: {
		builderLanguage: { type: String, required: true },
		id: { type: String, required: true },
		readonly: { type: Boolean, required: true }
	},
	watch: {
		fncSchema: {
			handler() { this.reset(false); },
			immediate: true
		}
	},
	mounted() {
		this.$store.commit('keyDownHandlerAdd', { fnc: this.set, key: 's', keyCtrl: true });

		// set defaults
		this.holderCollectionModuleId = this.module.id;
		this.holderFncBackendModuleId = this.module.id;
		this.holderFncFrontendModuleId = this.module.id;
		this.holderPresetModuleId = this.module.id;
	},
	unmounted() {
		this.$store.commit('keyDownHandlerDel', this.set);
	},
	data() {
		return {
			// inputs
			fnc: false,  // function being edited in this component
			fncCopy: {}, // copy of function from schema when component last reset

			// states
			appFunctions: [
				'block_inputs', 'client_execute_keystrokes', 'copy_to_clipboard', 'dialog_show', 'form_close',
				'form_fields_refresh', 'form_parent_refresh', 'form_open', 'form_set_title', 'form_show_message',
				'get_e2ee_data_key', 'get_e2ee_data_value', 'get_form_is_fullpage', 'get_language_code',
				'get_record_id', 'get_role_ids', 'get_url_query_string', 'get_user_id', 'global_search_start',
				'go_back', 'has_role', 'logoff', 'pdf_create', 'pdf_create_utf8', 'record_delete', 'record_new',
				'record_reload', 'record_save', 'record_save_new', 'set_e2ee_by_user_ids',
				'set_e2ee_by_user_ids_and_relation', 'timer_clear', 'timer_clear_global', 'timer_set',
				'timer_set_global', 'url_open_as_download', 'url_open_as_tab', 'url_open_as_window'
			],
			appFunctionsAsync: [
				'dialog_show', 'get_e2ee_data_key', 'get_e2ee_data_value', 'pdf_create', 'pdf_create_utf8'
			],
			appFunctionsClientEvent: [
				'client_execute_keystrokes', 'copy_to_clipboard', 'form_open',
				'get_url_query_string', 'get_language_code', 'get_role_ids', 'get_user_id',
				'go_back', 'has_role', 'pdf_create', 'pdf_create_utf8', 'timer_clear_global',
				'timer_set_global'
			],
			entity: '', // selected placeholder entity
			entityId: null,
			entityJsModuleId: null,
			entityPgModuleId: null,
			hasReferences: false,
			holderCollectionFilter: '',
			holderCollectionIdsOpen: [],
			holderCollectionModuleId: null,
			holderFieldFilter: '',
			holderFieldIdsOpen: [],
			holderFieldOnlyData: true,
			holderPresetFilter: '',
			holderPresetModuleId: null,
			holderFncBackendFilter: '',
			holderFncBackendModuleId: null,
			holderFncFrontendFilter: '',
			holderFncFrontendModuleId: null,
			holderRelationIdsOpen: [],
			holderVariableFilter: '',
			holderVariableIdsOpen: [],
			showHolderCollection: false,
			showHolderFields: false,
			showHolderFncBackend: false,
			showHolderFncFrontend: false,
			showHolderFncInstance: false,
			showHolderPreset: false,
			showHolderVariable: false,
			showLookup: false,
			showPreview: false,
			showSidebar: true,
			tabTarget: 'content'
		};
	},
	computed: {
		fieldsSorted: s => {
			const out = [];
			for (const id in s.entityIdMapRef.field) {
				const f = s.fieldIdMap[id];
				out.push({
					icon: s.getFieldIcon(f),
					id: id,
					isChart: f.content === 'chart',
					isData: f.content === 'data',
					isDataFile: f.content === 'data' && s.isAttributeFiles(s.attributeIdMap[f.attributeId].content),
					isMap: f.content === 'map',
					isVariable: f.content === 'variable',
					name: s.displayFieldName(id),
					ref: s.entityIdMapRef.field[id]
				});
			}
			return out.sort((a, b) => a.ref - b.ref);
		},
		variablesSorted: s => {
			const out = [];
			const addVariable = v => {
				v.icon = getAttributeIcon(v.content, v.contentUse, false, false);
				out.push(v);
			};

			// form assigned variables
			for (const v of s.moduleIdMap[s.module.id].variables) {
				if (v.formId === s.fnc.formId && s.fnc.formId !== null)
					addVariable(v);
			}
			// global variables
			for (const v of s.moduleIdMap[s.module.id].variables) {
				if (v.formId === null)
					addVariable(v);
			}
			return out;
		},
		insertEntity: s => {
			if (s.entityId === null)
				return null;

			let text = '';
			let postfix = '';
			const prefix = 'app';
			const postfixAsync = '.then('
				+ '\n\tres => { }, // if success: return value in \'res\''
				+ '\n\terr => { }  // if error: error message in \'err\'\n)'
				;
			let mod, rel, col, fnc, frm, opt, args, prs, pat;

			// build unique placeholder name
			switch (s.entity) {
				case 'appFunction':
					opt = s.capApp.helpJsArgs[s.entityId] !== undefined ? s.capApp.helpJsArgs[s.entityId].join(', ') : '';
					postfix = s.appFunctionsAsync.includes(s.entityId) ? postfixAsync : '';
					text = `${prefix}.${s.entityId}(${opt})${postfix}`;
					break;
				case 'collection_read': // fallthrough
				case 'collection_update':
					col = s.collectionIdMap[s.entityId];
					mod = s.moduleIdMap[col.moduleId];
					{
						const columns = [];
						for (let i = 0, j = col.columns.length; i < j; i++) {
							columns.push(`{column:${i}}`);
						}
						switch (s.entity) {
							case 'collection_read': text = `${prefix}.collection_read({${mod.name}.${col.name}},[${columns.join(',')}])`; break;
							case 'collection_update': text = `${prefix}.collection_update({${mod.name}.${col.name}})${postfixAsync}`; break;
						}
					}
					break;
				case 'field_id_get': text = `${prefix}.get_field_id({${s.displayFieldName(s.entityId)}})`; break;
				case 'field_value_get': text = `${prefix}.get_field_value({${s.displayFieldName(s.entityId)}})`; break;
				case 'field_value_get_changed': text = `${prefix}.get_field_value_changed({${s.displayFieldName(s.entityId)}})`; break;
				case 'field_value_get_file_links': text = `${prefix}.get_field_file_links({${s.displayFieldName(s.entityId)}})`; break;
				case 'field_value_set': text = `${prefix}.set_field_value({${s.displayFieldName(s.entityId)}}, ${s.capApp.value}, ${s.capApp.valueInit})`; break;
				case 'field_caption_set': text = `${prefix}.set_field_caption({${s.displayFieldName(s.entityId)}}, ${s.capApp.value})`; break;
				case 'field_chart_set': text = `${prefix}.set_field_chart({${s.displayFieldName(s.entityId)}}, ${s.capApp.value})`; break;
				case 'field_error_set': text = `${prefix}.set_field_error({${s.displayFieldName(s.entityId)}}, ${s.capApp.value})`; break;
				case 'field_focus_set': text = `${prefix}.set_field_focus({${s.displayFieldName(s.entityId)}})`; break;
				case 'field_map_coords_set': text = `${prefix}.set_field_map_coords({${s.displayFieldName(s.entityId)}}, ${s.capApp.valueCoords})`; break;
				case 'field_order_set': text = `${prefix}.set_field_order({${s.displayFieldName(s.entityId)}}, ${s.capApp.value})`; break;
				case 'form':
					frm = s.formIdMap[s.entityId];
					mod = s.moduleIdMap[frm.moduleId];
					text = `${prefix}.open_form({${mod.name}.${frm.name}},0,false)`;
					break;
				case 'jsFunction':
					fnc = s.jsFunctionIdMap[s.entityId];
					mod = s.moduleIdMap[fnc.moduleId];
					args = fnc.codeArgs === '' ? '' : `, ${fnc.codeArgs}`;
					text = fnc.formId === null
						? `${prefix}.call_frontend({${mod.name}.${fnc.name}}${args})`
						: `${prefix}.call_frontend({${mod.name}.${s.formIdMap[fnc.formId].name}.${fnc.name}}${args})`;
					break;
				case 'pgFunction':
					fnc = s.pgFunctionIdMap[s.entityId];
					mod = s.moduleIdMap[fnc.moduleId];
					args = fnc.codeArgs === '' ? '' : `, ${fnc.codeArgs}`;
					text = `${prefix}.call_backend({${mod.name}.${fnc.name}}${args})${postfixAsync}`;
					break;
				case 'preset':
					prs = s.presetIdMap[s.entityId];
					rel = s.relationIdMap[prs.relationId];
					mod = s.moduleIdMap[rel.moduleId];
					pat = new RegExp(`[\{\}]`, 'g');

					text = !pat.test(prs.name)
						? `${prefix}.get_preset_record_id({${mod.name}.${rel.name}.${prs.name}})`
						: `${prefix}.get_preset_record_id('${s.entityId}')`;
					break;
				case 'variable_get': // fallthrough
				case 'variable_set':
					{
						const va = s.variableIdMap[s.entityId];
						const frmOpt = va.formId === null ? '' : `.${s.formIdMap[va.formId].name}`;
						const mode = s.entity === 'variable_get' ? 'get' : 'set';
						const value = s.entity === 'variable_get' ? '' : `, ${s.capApp.value}`;
						text = `${prefix}.${mode}_variable({${s.module.name}${frmOpt}.${va.name}}${value})`;
						break;
					}
			}
			return text;
		},
		jsFunctionsSorted: s => s.moduleIdMap[s.holderFncFrontendModuleId].jsFunctions.filter(v => v.formId === s.fnc.formId && s.fnc.formId !== null).concat(
			s.moduleIdMap[s.holderFncFrontendModuleId].jsFunctions.filter(v => v.formId === null)),

		// inputs
		fncBody: {
			get() { return this.placeholdersSet(this.fnc.codeFunction); },
			set(v) { this.fnc.codeFunction = this.placeholdersUnset(v); }
		},

		// simple
		entityIdMapRef: s => s.fnc.formId === null ? {} : s.getFormEntityMapRef(s.form.fields, s.form.actions),
		fieldIdMap: s => s.fnc.formId === null ? {} : s.getFieldMap(s.formIdMap[s.fnc.formId].fields),
		fncSchema: s => s.jsFunctionIdMap[s.id] === undefined ? false : s.jsFunctionIdMap[s.id],
		form: s => s.fnc.formId === null ? false : s.formIdMap[s.fnc.formId],
		isChanged: s => !s.deepIsEqual(s.fnc, s.fncSchema),
		module: s => s.fnc === false ? false : s.moduleIdMap[s.fnc.moduleId],
		modulesData: s => s.getDependentModules(s.module).filter(v => v.relations.length !== 0),
		modulesFncBackend: s => s.getDependentModules(s.module).filter(v => v.id === s.module.id || v.pgFunctions.filter(v => v.isFrontendExec).length !== 0),
		modulesFncFrontend: s => s.getDependentModules(s.module).filter(v => v.id === s.module.id || v.jsFunctions.length !== 0),
		preview: s => !s.showPreview ? '' : s.placeholdersUnset(s.fncBody),

		// stores
		moduleIdMap: s => s.$store.getters['schema/moduleIdMap'],
		moduleNameMap: s => s.$store.getters['schema/moduleNameMap'],
		relationIdMap: s => s.$store.getters['schema/relationIdMap'],
		presetIdMap: s => s.$store.getters['schema/presetIdMap'],
		attributeIdMap: s => s.$store.getters['schema/attributeIdMap'],
		collectionIdMap: s => s.$store.getters['schema/collectionIdMap'],
		formIdMap: s => s.$store.getters['schema/formIdMap'],
		jsFunctionIdMap: s => s.$store.getters['schema/jsFunctionIdMap'],
		pgFunctionIdMap: s => s.$store.getters['schema/pgFunctionIdMap'],
		variableIdMap: s => s.$store.getters['schema/variableIdMap'],
		capApp: s => s.$store.getters.captions.builder.function,
		capGen: s => s.$store.getters.captions.generic
	},
	methods: {
		// externals
		copyValueDialog,
		deepIsEqual,
		dialogDeleteAsk,
		getAttributeIcon,
		getDependentModules,
		getFieldIcon,
		getFieldTitle,
		getFieldMap,
		getFormEntityMapRef,
		getFunctionHelp,
		getHasAnyReferences,
		getItemTitle,
		getItemTitlePath,
		getValidDbCharsForRx,
		isAttributeFiles,

		// presentation
		displayFieldName(fieldId) {
			const f = this.fieldIdMap[fieldId];
			return f === undefined ? '-' : `F${this.entityIdMapRef.field[f.id]}::${this.getFieldTitle(f)}`;
		},
		radioIcon(entity, id) {
			return this.entity === entity && this.entityId === id ? 'radio1.png' : 'radio0.png';
		},

		// actions
		openForm() {
			this.$router.push(`/builder/form/${this.fnc.formId}`);
		},
		reset(manuelReset) {
			if (this.fncSchema !== false && (manuelReset || !this.deepIsEqual(this.fncCopy, this.fncSchema))) {
				this.fnc = JSON.parse(JSON.stringify(this.fncSchema));
				this.fncCopy = JSON.parse(JSON.stringify(this.fncSchema));
			}
		},
		selectEntity(entity, id) {
			if (entity === this.entity && id === this.entityId) {
				this.entityId = null;
				return;
			}
			this.entity = entity;
			this.entityId = id;
		},
		toggleCollectionShow(id) {
			const pos = this.holderCollectionIdsOpen.indexOf(id);
			if (pos === -1) this.holderCollectionIdsOpen.push(id);
			else this.holderCollectionIdsOpen.splice(pos, 1);
		},
		toggleFieldShow(id) {
			const pos = this.holderFieldIdsOpen.indexOf(id);
			if (pos === -1) this.holderFieldIdsOpen.push(id);
			else this.holderFieldIdsOpen.splice(pos, 1);
		},
		toggleRelationShow(id) {
			const pos = this.holderRelationIdsOpen.indexOf(id);
			if (pos === -1) this.holderRelationIdsOpen.push(id);
			else this.holderRelationIdsOpen.splice(pos, 1);
		},
		toggleVariableShow(id) {
			const pos = this.holderVariableIdsOpen.indexOf(id);
			if (pos === -1) this.holderVariableIdsOpen.push(id);
			else this.holderVariableIdsOpen.splice(pos, 1);
		},
		toggleEntity(entityName, id) {
			if (this.entity === entityName && this.entityId === id) {
				this.entity = '';
				this.entityId = null;
				return;
			}
			this.entity = entityName;
			this.entityId = id;
		},
		showHelp(top, text, args) {
			if (args !== undefined)
				text = text.replace('{ARGS}', `<blockquote>${args.join(',<br />')}</blockquote>`);

			this.$store.commit('dialog', {
				captionTop: top,
				captionBody: text
			});
		},

		// placeholders are used for storing entities via ID instead of name (which can change)
		placeholdersSet(body) {
			const uuid = '[a-z0-9\-]{36}';
			const prefix = 'app';
			let pat;

			// replace collection & column IDs with placeholders
			pat = new RegExp(`${prefix}\.collection_(read|update)\\('(${uuid})'(,\\[([a-z0-9\\-\\s,']*)\\])?`, 'g');
			body = body.replace(pat, (match, mode, collectionId, optional, columnArray) => {
				if (this.collectionIdMap[collectionId] === 'undefined')
					return match;

				const collection = this.collectionIdMap[collectionId];
				const module = this.moduleIdMap[collection.moduleId];

				if (mode === 'update')
					return `${prefix}.collection_update({${module.name}.${collection.name}}`;

				const columns = [];
				const matches = columnArray.match(new RegExp(`${uuid}`, 'g'));
				for (let i = 0, j = matches.length; i < j; i++) {
					for (let x = 0, y = collection.columns.length; x < y; x++) {
						if (collection.columns[x].id === matches[i])
							columns.push(`{column:${x}}`);
					}
				}
				return `${prefix}.collection_read({${module.name}.${collection.name}},[${columns.join(',')}]`;
			});

			// replace field IDs with placeholders
			pat = new RegExp(`${prefix}\.(get|set)_field_(value|value_changed|caption|chart|map_coords|error|focus|order|file_links|id)\\('(${uuid})'`, 'g');
			body = body.replace(pat, (match, mode, part, id) => this.fieldIdMap[id] !== undefined
				? `${prefix}.${mode}_field_${part}({${this.displayFieldName(id)}}` : match
			);

			// replace function IDs with placeholders
			pat = new RegExp(`${prefix}\.call_(backend|frontend)\\('(${uuid})'`, 'g');
			body = body.replace(pat, (match, fncMode, id) => {

				if (fncMode === 'backend' && this.pgFunctionIdMap[id] !== 'undefined') {
					const fnc = this.pgFunctionIdMap[id];
					const mod = this.moduleIdMap[fnc.moduleId];
					return `${prefix}.call_backend({${mod.name}.${fnc.name}}`;
				}
				else if (fncMode === 'frontend' && this.jsFunctionIdMap[id] !== 'undefined') {
					const fnc = this.jsFunctionIdMap[id];
					const mod = this.moduleIdMap[fnc.moduleId];

					if (fnc.formId === null)
						return `${prefix}.call_frontend({${mod.name}.${fnc.name}}`;

					const form = this.formIdMap[fnc.formId];
					return `${prefix}.call_${fncMode}({${mod.name}.${form.name}.${fnc.name}}`;
				}
				return match;
			});

			// replace variable IDs with placeholders
			pat = new RegExp(`${prefix}\.(get|set)_variable\\('(${uuid})'`, 'g');
			body = body.replace(pat, (match, mode, variableId) => {
				if (this.variableIdMap[variableId] === 'undefined')
					return match;

				const variable = this.variableIdMap[variableId];
				const module = this.moduleIdMap[variable.moduleId];
				const frmOpt = variable.formId === null ? '' : `.${this.formIdMap[variable.formId].name}`;

				return `${prefix}.${mode}_variable({${module.name}${frmOpt}.${variable.name}}`;
			});

			// replace presets with placeholders
			// preset name may not include closed curly bracket '}'
			pat = new RegExp(`${prefix}\\.get_preset_record_id\\(\\'([a-z0-9\\-]{36})\\'\\)`, 'g');
			body = body.replace(pat, (match, presetId) => {
				const prs = this.presetIdMap[presetId];
				const rel = this.relationIdMap[prs.relationId];
				const mod = this.moduleIdMap[rel.moduleId];
				const pat = new RegExp(`[\{\}]`, 'g');

				if (prs !== undefined && !pat.test(prs.name))
					return `${prefix}.get_preset_record_id({${mod.name}.${rel.name}.${prs.name}})`;

				return match;
			});
			return body;
		},
		placeholdersUnset(body) {
			const dbChars = this.getValidDbCharsForRx();
			const prefix = 'app';
			let pat;

			// replace collection & column placeholders
			// stored as: app.collection_read({module.collection},[column1,column2,...])
			pat = new RegExp(`${prefix}\.collection_(read|update)\\(\{(${dbChars})\.([^\.\}]+)\}(,\\[(.*)\\])?`, 'g');
			body = body.replace(pat, (match, mode, modName, colName, optional, columnArray) => {
				if (this.moduleNameMap[modName] === undefined)
					return match;

				const mod = this.moduleNameMap[modName];
				let col = false;

				for (const k in this.collectionIdMap) {
					if (this.collectionIdMap[k].moduleId === mod.id && this.collectionIdMap[k].name === colName)
						col = this.collectionIdMap[k];
				}
				if (col === false)
					return false;

				if (mode === 'update')
					return `${prefix}.collection_update('${col.id}'`;

				const columnIds = [];
				const columns = columnArray.split(',');

				for (const c of columns) {
					const columnIndex = parseInt(c.replace('{column:', '').replace('}', ''), 10);

					if (col.columns.length <= columnIndex)
						return match;

					columnIds.push(`'${col.columns[columnIndex].id}'`);
				}
				return `${prefix}.collection_read('${col.id}',[${columnIds.join(',')}]`;
			});

			// replace field get/set value/caption/error/focus/etc. placeholders
			// stored as: app.get_field_value({F12::0 display_name... or app.get_field_value({F13::Container...
			pat = new RegExp(`${prefix}\.(get|set)_field_(value|value_changed|caption|chart|map_coords|error|focus|order|file_links|id)\\(\{F(\\d+)\\:\\:.*?\}`, 'g');
			body = body.replace(pat, (match, mode, part, ref) => {
				for (const fieldId in this.entityIdMapRef.field) {
					if (this.entityIdMapRef.field[fieldId] === parseInt(ref, 10))
						return `${prefix}.${mode}_field_${part}('${fieldId}'`;
				}
				return match;
			});

			// replace backend function placeholders
			// stored as: app.call_backend({module.function},12...
			pat = new RegExp(`${prefix}\.call_backend\\(\{(${dbChars})\.(${dbChars})\}`, 'g');
			body = body.replace(pat, (match, modName, fncName) => {
				if (this.moduleNameMap[modName] === undefined)
					return match;

				const mod = this.moduleNameMap[modName];
				let fnc = false;

				for (let i = 0, j = mod.pgFunctions.length; i < j; i++) {
					if (mod.pgFunctions[i].name !== fncName)
						continue;

					fnc = mod.pgFunctions[i];
					break;
				}

				if (fnc === false)
					return match;

				return `${prefix}.call_backend('${fnc.id}'`;
			});

			// replace global frontend function placeholders
			// stored as: app.call_frontend({module.function},12...
			pat = new RegExp(`${prefix}\.call_frontend\\(\{(${dbChars})\.([^\.\}]+)\}`, 'g');
			body = body.replace(pat, (match, modName, fncName) => {
				if (this.moduleNameMap[modName] === undefined)
					return match;

				const mod = this.moduleNameMap[modName];

				for (const f of mod.jsFunctions) {
					if (f.formId === null && f.name === fncName)
						return `${prefix}.call_frontend('${f.id}'`;
				}
				return match;
			});

			// replace form assigned frontend function placeholders
			// stored as: app.call_frontend({module.form.function},12...
			pat = new RegExp(`${prefix}\.call_frontend\\(\{(${dbChars})\.([^\.\}]+)\.([^\.\}]+)\}`, 'g');
			body = body.replace(pat, (match, modName, frmName, fncName) => {
				if (this.form === false || this.moduleNameMap[modName] === undefined)
					return match;

				const mod = this.moduleNameMap[modName];

				for (const f of mod.jsFunctions) {
					if (f.formId !== null && f.formId === this.form.id && frmName === this.form.name && f.name === fncName)
						return `${prefix}.call_frontend('${f.id}'`;
				}
				return match;
			});

			// replace global variable placeholders
			// stored as: app.get_variable({module.variable})
			pat = new RegExp(`${prefix}\.(get|set)_variable\\(\{(${dbChars})\.([^\.\}]+)\}`, 'g');
			body = body.replace(pat, (match, mode, modName, vaName) => {
				if (this.moduleNameMap[modName] !== undefined) {
					const mod = this.moduleNameMap[modName];
					for (const k in this.variableIdMap) {
						if (this.variableIdMap[k].moduleId === mod.id && this.variableIdMap[k].name === vaName) {
							return `${prefix}.${mode}_variable('${k}'`;
						}
					}
				}
				return match;
			});

			// replace form assigned variable placeholders
			// stored as: app.get_variable({module.form.variable})
			pat = new RegExp(`${prefix}\.(get|set)_variable\\(\{(${dbChars})\.([^\.\}]+)\.([^\.\}]+)\}`, 'g');
			body = body.replace(pat, (match, mode, modName, frmName, vaName) => {
				if (this.form !== false && this.moduleNameMap[modName] !== undefined) {
					const mod = this.moduleNameMap[modName];
					for (const k in this.variableIdMap) {
						const va = this.variableIdMap[k];
						if (va.formId !== null && va.formId === this.form.id && frmName === this.form.name && va.moduleId === mod.id && va.name === vaName) {
							return `${prefix}.${mode}_variable('${k}'`;
						}
					}
				}
				return match;
			});

			// replace preset placeholders
			// stored as: app.get_preset_record_id({MOD_NAME.REL_NAME.PRESET_NAME})
			pat = new RegExp(`${prefix}\.get_preset_record_id\\(\\{(${dbChars})\\.(${dbChars})\\.([^\}]*)\\}\\)`, 'g');
			body = body.replace(pat, (match, modName, relName, presetName) => {
				const mod = this.moduleNameMap[modName];
				if (mod !== undefined) {
					for (const r of mod.relations) {
						if (r.name !== relName)
							continue;

						for (const p of r.presets) {
							if (p.name === presetName)
								return `${prefix}.get_preset_record_id('${p.id}')`;
						}
					}
				}
				return match;
			});
			return body;
		},

		// backend calls
		delCheck() {
			this.hasReferences = this.getHasAnyReferences(this.module, 'jsFunction', this.id, false);
			if (this.hasReferences) {
				this.showLookup = true;
				return;
			}
			this.dialogDeleteAsk(this.del, this.capApp.dialog.delete);
		},
		del() {
			ws.send('jsFunction', 'del', this.fnc.id, true).then(
				() => {
					this.$root.schemaReload(this.fnc.moduleId);
					this.$router.push(`/builder/js-functions/${this.fnc.moduleId}`);
				},
				this.$root.genericError
			);
		},
		set() {
			ws.send('jsFunction', 'set', this.fnc, true).then(
				() => this.$root.schemaReload(this.module.id),
				this.$root.genericError
			);
		}
	}
};
