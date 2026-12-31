import MyCalendar from './calendar.js';
import MyChart from './chart.js';
import MyGantt from './gantt.js';
import MyInputBarcode from './inputBarcode.js';
import MyInputCode from './inputCode.js';
import MyInputColor from './inputColor.js';
import MyInputDate from './inputDate.js';
import MyInputDecimal from './inputDecimal.js';
import MyInputDrawing from './inputDrawing.js';
import MyInputFiles from './inputFiles.js';
import MyInputIframe from './inputIframe.js';
import MyInputLogin from './inputLogin.js';
import MyInputRating from './inputRating.js';
import MyInputRichtext from './inputRichtext.js';
import MyInputSelect from './inputSelect.js';
import MyInputUuid from './inputUuid.js';
import MyKanban from './kanban.js';
import MyList from './list.js';
import MyMap from './map.js';
import { hasAccessToAttribute } from './shared/access.js';
import {
	getIndexAttributeId, isAttributeBoolean, isAttributeDecimal, isAttributeFiles,
	isAttributeInteger, isAttributeRegconfig, isAttributeRelationship, isAttributeString,
	isAttributeUuid
} from './shared/attribute.js';
import { getFieldHasQuery } from './shared/builder.js';
import { getTemplateQuery } from './shared/builderTemplate.js';
import { getFlexStyle, getFormPopUpConfig, setGetterArgs } from './shared/form.js';
import { getLineBreaksParsedToHtml, getLinkMeta, openLink } from './shared/generic.js';
import { srcBase64 } from './shared/image.js';
import { getCaption } from './shared/language.js';
import { layoutSettleSpace } from './shared/layout.js';
import { variableValueGet, variableValueSet } from './shared/variable.js';

export default {
	name: 'my-field',
	components: {
		MyCalendar, MyChart, MyGantt, MyKanban, MyInputBarcode, MyInputCode,
		MyInputColor, MyInputDate, MyInputDecimal, MyInputDrawing, MyInputFiles,
		MyInputIframe, MyInputLogin, MyInputRating, MyInputRichtext,
		MyInputSelect, MyInputUuid, MyList, MyMap
	},
	template: `<div class="field"
		v-if="isActive"
		:class="domClass"
		:data-field-id="field.id"
		:data-field-is-valid="isValid ? '1' : '0'"
		:style="domStyle"
	>
		<template v-if="isData || isList || isTabs || isCalendar || isKanban || isChart || isMap">

			<div class="field-caption"
				v-if="isWithCaption"
				:class="{ invalid:showInvalid }"
			>
				<img src="images/lock.png" v-if="isEncrypted" :title="capApp.dialog.encrypted" />
				<span>{{ caption }}</span>
			</div>

			<div class="field-content dropdownParent" ref="content"
				:class="{ data:isData, dropdownShow, disabled:isReadonly, isSingleField:isAlone, isMultiline }"
			>
				<!-- data field icon -->
				<div class="field-icon" v-if="isWithIcon">
					<img :src="srcBase64(iconIdMap[iconId].file)" />
				</div>

				<!-- calendar -->
				<my-calendar
					v-if="isCalendar && !field.gantt"
					@clickColumn="columnAction"
					@clipboard="$emit('clipboard')"
					@closeInline="closeInline"
					@openForm="(...args) => openForm(args[0],args[1],args[2],null,null)"
					@recordCountChange="$emit('set-counter',field.id,$event)"
					@setArgs="(...args) => $emit('set-form-args',...args)"
					@setCollectionIndexes="setCollectionIndexes"
					@setLoginOption="setLoginOption"
					:attributeIdColor="field.attributeIdColor"
					:attributeIdDate0="field.attributeIdDate0"
					:attributeIdDate1="field.attributeIdDate1"
					:choices
					:columns
					:collections="field.collections"
					:collectionIdMapIndexes
					:dataOptions
					:daysShowDef="field.days"
					:daysShowToggle="field.daysToggle"
					:fieldId="field.id"
					:filters
					:formLoading
					:hasOpenForm="field.openForm !== null"
					:iconId="iconId ? iconId : null"
					:ics="field.ics"
					:indexColor="field.indexColor"
					:indexDate0="field.indexDate0"
					:indexDate1="field.indexDate1"
					:isHidden
					:isSingleField="isAlone"
					:loadWhileHidden="parentIsCounting"
					:loginOptions
					:moduleId
					:popUpFormInline
					:query
					:usesPageHistory="isAloneInForm && !formIsEmbedded"
				/>

				<!-- gantt -->
				<my-gantt
					v-if="isCalendar && field.gantt"
					@closeInline="closeInline"
					@clickColumn="columnAction"
					@openForm="(...args) => openForm(args[0],args[1],args[2],null,null)"
					@setArgs="(...args) => $emit('set-form-args',...args)"
					@setCollectionIndexes="setCollectionIndexes"
					@setLoginOption="setLoginOption"
					:attributeIdColor="field.attributeIdColor"
					:attributeIdDate0="field.attributeIdDate0"
					:attributeIdDate1="field.attributeIdDate1"
					:choices
					:columns
					:collections="field.collections"
					:collectionIdMapIndexes
					:dataOptions
					:fieldId="field.id"
					:days0="field.dateRange0 / 86400"
					:days1="field.dateRange1 / 86400"
					:filters
					:formLoading
					:hasOpenForm="field.openForm !== null"
					:iconId="iconId ? iconId : null"
					:indexColor="field.indexColor"
					:indexDate0="field.indexDate0"
					:indexDate1="field.indexDate1"
					:isHidden
					:isSingleField="isAlone"
					:loginOptions
					:moduleId
					:popUpFormInline="popUpFormInline"
					:stepTypeDefault="field.ganttSteps"
					:stepTypesShown="field.ganttStepsShown"
					:query
					:usesHotkeys="isAlone"
					:usesPageHistory="isAloneInForm && !formIsEmbedded"
				/>

				<!-- kanban -->
				<my-kanban
					v-if="isKanban"
					@clickColumn="columnAction"
					@clipboard="$emit('clipboard')"
					@closeInline="closeInline"
					@openForm="(...args) => openForm(args[0],args[1],args[2],null,null)"
					@recordCountChange="$emit('set-counter',field.id,$event)"
					@setCollectionIndexes="setCollectionIndexes"
					@setLoginOption="setLoginOption"
					:attributeIdSort="field.attributeIdSort"
					:choices
					:columns
					:collections="field.collections"
					:collectionIdMapIndexes
					:dataOptions
					:fieldId="field.id"
					:filters
					:formLoading
					:hasOpenForm="field.openForm !== null"
					:iconId="iconId ? iconId : null"
					:isHidden
					:isSingleField="isAlone"
					:loadWhileHidden="parentIsCounting"
					:loginOptions
					:moduleId
					:popUpFormInline="popUpFormInline"
					:relationIndexData="field.relationIndexData"
					:relationIndexAxisX="field.relationIndexAxisX"
					:relationIndexAxisY="field.relationIndexAxisY"
					:query
				/>

				<!-- chart -->
				<my-chart
					v-if="isChart"
					@set-login-option="setLoginOption"
					:choices
					:columns
					:filters
					:formLoading
					:isHidden
					:limit="query.fixedLimit"
					:loginOptions
					:moduleId
					:needsHeader="isAlone"
					:optionJson="field.chartOption"
					:optionOverwrite="fieldIdMapOverwrite.chart[field.id]"
					:query
				/>

				<!-- list -->
				<my-list
					v-if="isList"
					@clickColumn="columnAction"
					@clipboard="$emit('clipboard')"
					@closeInline="closeInline"
					@openForm="(...args) => openForm(args[0],[],args[1],null,args[2])"
					@openFormBulk="(...args) => openForm(args[0],[],args[1],'bulk',args[2])"
					@recordCountChange="$emit('set-counter',field.id,$event)"
					@setArgs="(...args) => $emit('set-form-args',...args)"
					@setColumnIdsByUser="setColumnIdsByUser"
					@setCollectionIndexes="setCollectionIndexes"
					@setIndexRecordIds="$emit('set-index-record-ids',field.id,$event)"
					@setLoginOption="setLoginOption"
					:autoRenewDefault="field.autoRenew"
					:caption="isAlone ? caption : ''"
					:choices
					:collections="field.collections"
					:collectionIdMapIndexes="collectionIdMapIndexes"
					:columns
					:columnsAll="field.columns"
					:csvExport="field.csvExport"
					:csvImport="field.csvImport"
					:dataOptions="dataOptions"
					:filterQuick="field.filterQuick"
					:filters
					:filtersInput
					:formLoading
					:hasOpenForm="field.openForm !== null"
					:hasOpenFormBulk="field.openFormBulk !== null"
					:headerShowDef="!field.flags.includes('collapseHeader')"
					:isHidden
					:isSingleField="isAlone"
					:layoutDefault="field.layout"
					:limitDefault="query.fixedLimit === 0 ? field.resultLimit : query.fixedLimit"
					:loadWhileHidden="parentIsCounting"
					:loginOptions
					:moduleId
					:popUpFormInline
					:query
					:userFilters="!field.flags.includes('noFilters')"
					:userOptions="!field.flags.includes('noOptions')"
					:userOrders="!field.flags.includes('noOrders')"
					:usesPageHistory="isAloneInForm && !formIsEmbedded"
				>
					<template #input-icon>
						<div class="field-icon" v-if="iconId">
							<img :src="srcBase64(iconIdMap[iconId].file)" />
						</div>
					</template>
				</my-list>

				<!-- map -->
				<my-map v-if="isMap"
					@closeInline="closeInline"
					@openForm="(...args) => openForm(...args)"
					@setLoginOption="setLoginOption"
					:coords="fieldIdMapOverwrite.mapCoords[field.id] ?? null"
					:fieldId="field.id"
					:formLoading
					:isHidden
					:isSingleField="isAlone"
					:layerDataDefinitions="field.layersData"
					:layerIdMapFilters="layerFilters"
					:loginOptions
					:moduleId
					:popUpFormInline
					:readonly="isReadonly"
				/>

				<!-- tabs -->
				<div class="tabs" v-if="isTabs" :class="{ isSingleField:isAlone }">
					<div class="tabs-entries" :class="{ collapsed:tabsCollabsed }">
						<div class="tabs-entry" v-if="iconId">
							<img class="tabs-icon" :src="srcBase64(iconIdMap[iconId].file)" />
						</div>
						<div class="tabs-entry"
							v-if="tabLayoutElements.length !== 0 || isTabsSingle"
							v-for="(t,i) in field.tabs"
							v-show="!tabIndexesHidden.includes(i)"
							@click="setTab(i)"
							:class="getTabClasses(i)"
						>
							<my-label
								:caption="tabLayoutElements.includes('label') || t.iconId === null ? tabIndexesTitle[i] : ''"
								:captionTitle="tabIndexesTitle[i]"
								:error="formBadSave && tabIndexesInvalidFields.includes(i)"
								:imageBase64="tabLayoutElements.includes('icon') && t.iconId !== null ? srcBase64(iconIdMap[t.iconId].file) : ''"
							/>
						</div>
						<div class="tabs-entry select" v-if="tabLayoutElements.length === 0 && !isTabsSingle">
							<my-label
								v-if="field.tabs[tabIndexShow].iconId !== null"
								:captionTitle="tabIndexesTitle[tabIndexShow]"
								:imageBase64="srcBase64(iconIdMap[field.tabs[tabIndexShow].iconId].file)"
							/>
							<select @change="setTab(parseInt($event.target.value))" :value="tabIndexShow">
								<template v-for="(t,i) in field.tabs">
									<option v-if="!tabIndexesHidden.includes(i)" :value="i">
										{{ tabIndexesTitle[i] }}
									</option>
								</template>
							</select>
						</div>
						<div class="tabs-entry empty grow" ref="tabsEmpty" v-show="!isTabsSingle"></div>
						<div class="tabs-entry clickable collapse" v-if="field.collapseAllow" @click="setTagsCollapsed(!tabsCollabsed)">
							<img class="tabs-icon" :src="tabsCollabsed ? 'images/pageDown.png' : 'images/pageUp.png'" />
						</div>
					</div>
					<div class="fields"
						v-for="(t,i) in field.tabs"
						v-show="!tabsCollabsed && i === tabIndexShow"
						:class="{ onlyOne:t.fields.length === 1 && t.fields[0].content !== 'container' }"
					>
						<!-- tab children -->
						<my-field flexDirParent="column" :ref="'tabField_'+f.id"
							v-for="f in t.fields"
							@clipboard="$emit('clipboard')"
							@executeFunction="(...args) => $emit('executeFunction',...args)"
							@open-doc="openDoc"
							@open-form="(...args) => $emit('open-form',...args)"
							@set-counter="(...args) => setTabCounter(i,args[0],args[1])"
							@set-form-args="(...args) => $emit('set-form-args',...args)"
							@set-index-record-ids="(...args) => $emit('set-index-record-ids',...args)"
							@set-touched="(...args) => $emit('set-touched',...args)"
							@set-valid="(...args) => $emit('set-valid',...args)"
							@set-value="(...args) => $emit('set-value',...args)"
							:entityIdMapEffect
							:favoriteId
							:field="f"
							:fieldIdsChanged
							:fieldIdsInvalid
							:fieldIdsTouched
							:fieldIdMapOverwrite
							:fieldIdMapOptions
							:fieldIdMapProcessed
							:formBadSave
							:formBlockInputs
							:formIsEmbedded
							:formLoading
							:isAloneInTab="t.fields.length === 1"
							:isAloneInForm="false"
							:isBulkUpdate
							:joinsIndexMap
							:key="f.id"
							:moduleId
							:parentIsCounting="t.contentCounter && !tabIndexesHidden.includes(i)"
							:parentIsHidden="isHidden || i !== tabIndexShow"
							:values="values"
							:variableIdMapLocal
						/>
					</div>
				</div>

				<!-- text input -->
				<input class="field-input" data-is-input="1"
					v-if="isLineInput"
					v-model="value"
					:class="{ invalid:showInvalid }"
					:disabled="isReadonly"
					:placeholder="capGen.threeDots"
					:type="lineInputType"
				/>

				<!-- decimal input -->
				<my-input-decimal
					v-if="isDecimal"
					v-model="value"
					:allowNull="true"
					:embedded="true"
					:length="attribute.length"
					:lengthFract="attribute.lengthFract"
					:readonly="isReadonly"
				/>

				<!-- iframe input -->
				<my-input-iframe
					v-if="isIframe"
					v-model="value"
					@copyToClipboard="copyToClipboard"
					@showHelp="showHelp"
					:clipboard="isClipboard"
					:formLoading="formLoading"
					:hideInputs="field.flags.includes('hideInputs')"
					:isHidden
					:isWithHelp
					:monospace="isMonospace"
					:readonly="isReadonly"
				>
					<template #input-icon>
						<div class="field-icon inList" v-if="iconId">
							<img :src="srcBase64(iconIdMap[iconId].file)" />
						</div>
					</template>
				</my-input-iframe>

				<!-- UUID input -->
				<my-input-uuid
					v-if="isUuid"
					v-model="value"
					@copyToClipboard="copyToClipboard"
					@showHelp="showHelp"
					:isClipboard
					:isWithHelp
					:readonly="isReadonly"
				/>

				<!-- QR/barcode scanner -->
				<my-input-barcode
					v-if="isBarcode"
					v-model="value"
					@copyToClipboard="copyToClipboard"
					@showHelp="showHelp"
					:clipboard="isClipboard"
					:contentUse
					:hideInputs="field.flags.includes('hideInputs')"
					:isWithHelp
					:monospace="isMonospace"
					:readonly="isReadonly"
				>
					<template #input-icon>
						<div class="field-icon inList" v-if="iconId">
							<img :src="srcBase64(iconIdMap[iconId].file)" />
						</div>
					</template>
				</my-input-barcode>

				<!-- regconfig input -->
				<my-input-select
					v-if="isRegconfig"
					@copyToClipboard="copyToClipboard"
					@showDropdown="dropdownShow = $event"
					@showHelp="showHelp"
					@updated-text-input="regconfigInput = $event"
					@update:selected="value = $event;regconfigInput = ''"
					:dropdownShow
					:inputTextSet="value"
					:isClipboard
					:isWithHelp
					:nakedIcons="true"
					:options="regconfigOptions"
					:placeholder="capGen.threeDots"
					:readonly="isReadonly"
					:selected="value"
				/>

				<!-- code input -->
				<my-input-code
					v-if="isCode"
					v-model="value"
					:allowNull="true"
					:readonly="isReadonly"
				/>

				<!-- color input -->
				<my-input-color
					v-if="isColor"
					v-model="value"
					@copyToClipboard="copyToClipboard"
					@showDropdown="dropdownShow = $event"
					@showHelp="showHelp"
					:allowNull="true"
					:dropdownShow
					:isClipboard
					:isWithHelp
					:readonly="isReadonly"
				/>

				<!-- textarea input -->
				<textarea class="field-input textarea" data-is-input="1"
					v-if="isTextarea"
					v-model="value"
					:class="{ invalid:showInvalid }"
					:disabled="isReadonly"
				></textarea>

				<!-- richtext input -->
				<my-input-richtext
					v-if="isRichtext"
					v-model="value"
					@copyToClipboard="copyToClipboard"
					@showHelp="showHelp"
					:attributeIdFile="field.attributeIdAlt"
					:clipboard="isClipboard"
					:isHidden
					:isWithHelp
					:printCaption="caption"
					:readonly="isReadonly"
					:valueFiles="valueAlt"
				>
					<template #input-icon>
						<div class="field-icon inList" v-if="iconId">
							<img :src="srcBase64(iconIdMap[iconId].file)" />
						</div>
					</template>
				</my-input-richtext>

				<!-- rating input -->
				<my-input-rating
					v-if="isRating"
					v-model="value"
					:iconId
					:max="field.max !== null ? field.max : 5"
					:readonly="isReadonly"
				/>

				<!-- slider input -->
				<div class="slider-input" v-if="isSlider">
					<input class="range" type="range"
						v-model="value"
						:disabled="isReadonly"
						:min="field.min"
						:max="field.max"
					/>
					<input class="value" data-is-input="1"
						v-model="value"
						:disabled="isReadonly"
					/>
				</div>

				<!-- login input -->
				<my-input-login
					v-if="isLogin"
					v-model="value"
					@showDropdown="dropdownShow = $event"
					@showHelp="showHelp"
					:dropdownShow
					:isWithHelp
					:readonly="isReadonly"
					:placeholder="capGen.threeDots"
				/>

				<!-- date / datetime / time input -->
				<my-input-date
					v-if="isDateInput"
					@set-unix-from="value = $event"
					@set-unix-to="valueAlt = $event"
					@set-view-month="setLoginOption('dateTimeUseMonthView', $event)"
					@showDropdown="dropdownShow = $event"
					@showHelp="showHelp"
					:dropdownShow
					:isDate="isDatetime || isDate"
					:isTime="isDatetime || isTime"
					:isRange="isDateRange"
					:isReadonly="isReadonly"
					:isWithHelp
					:unixFrom="value"
					:unixTo="valueAlt"
					:useMonth="dateTimeUseMonthView"
				/>

				<!-- drawing input -->
				<my-input-drawing
					v-if="isDrawing"
					v-model="value"
					@showHelp="showHelp"
					:formLoading="formLoading"
					:hideInputs="field.flags.includes('hideInputs')"
					:isHidden
					:isWithHelp
					:readonly="isReadonly"
				>
					<template #input-icon>
						<div class="field-icon" v-if="iconId">
							<img :src="srcBase64(iconIdMap[iconId].file)" />
						</div>
					</template>
				</my-input-drawing>

				<!-- boolean input -->
				<my-bool
					v-if="isBoolean"
					v-model="value"
					:readonly="isReadonly"
				/>

				<!-- files input -->
				<my-input-files
					v-if="isFiles"
					v-model="value"
					@file-count-change="$emit('set-counter',field.id,$event)"
					@set-login-option="setLoginOption"
					@showHelp="showHelp"
					:attributeId="field.attributeId"
					:countAllowed="field.max !== null ? field.max : 0"
					:fieldId="field.id"
					:formLoading
					:isHidden
					:isWithHelp
					:loginOptions
					:readonly="isReadonly"
					:recordId="joinsIndexMap[field.index].recordId"
					:showGallery="field.display === 'gallery'"
				>
					<template #input-icon>
						<div class="field-icon" v-if="iconId">
							<img :src="srcBase64(iconIdMap[iconId].file)" />
						</div>
					</template>
				</my-input-files>

				<!-- relationship input -->
				<my-list
					v-if="isRelationship"
					@clickColumn="columnAction"
					@openForm="(...args) => openForm(args[0],[],args[1],null,args[2])"
					@recordRemoved="relationshipRecordRemoved"
					@recordsSelected="relationshipRecordsSelected($event,false)"
					@recordsSelectedOriginal="relationshipRecordsSelected($event,true)"
					@setLoginOption="setLoginOption"
					@showDropdown="dropdownShow = $event"
					@showHelp="showHelp"
					:choices
					:columns
					:dataOptions="dataOptions"
					:dropdownShow
					:filterQuick="field.filterQuick"
					:filters
					:filtersInput
					:formLoading
					:hasOpenForm="!isVariable && field.openForm !== null"
					:header="false"
					:inputAsCategory="field.flags.includes('relCategory')"
					:inputAsFlow="isRelationshipFlow"
					:inputAutoSelect="field.autoSelect"
					:inputIsNew="isNew"
					:inputIsReadonly="isReadonly"
					:inputIsWithHelp="isWithHelp"
					:inputMulti="isRelationship1N"
					:inputRecordIds="relationshipRecordIds"
					:inputValid="!showInvalid"
					:isInput="true"
					:limitDefault="100"
					:loginOptions
					:moduleId
					:query
				>
					<template #input-icon>
						<div class="field-icon inList" v-if="iconId">
							<img :src="srcBase64(iconIdMap[iconId].file)" />
						</div>
					</template>
				</my-list>

				<div class="input-toolbar-sub field-actions" v-if="isWithAction" :class="{ isMultiline }">
					<my-button image="question.png"
						v-if="isWithActionHelp"
						@trigger="showHelp"
						:captionTitle="capGen.contextHelp"
						:naked="true"
					/>
					<my-button image="copyClipboard.png"
						v-if="isWithActionClipboard"
						@trigger="copyToClipboard"
						:active="value !== null"
						:captionTitle="capGen.button.copyClipboard"
						:naked="true"
					/>
					<my-button
						v-if="isWithActionPassword"
						@trigger="showPassword = !showPassword"
						:image="showPassword ? 'visible1.png' : 'visible0.png'"
						:naked="true"
					/>
					<my-button
						v-if="isWithActionLink"
						@trigger="openLink(link.href,link.blank)"
						:active="value !== null"
						:image="link.image"
						:naked="true"
					/>
				</div>
			</div>

			<!-- bulk notice -->
			<div class="captionSub" v-if="isBulkUpdate && isTouched && !isVariable">
				{{ capApp.bulkTouched }}
			</div>

			<!-- error text -->
			<div class="captionSub invalid" v-if="captionError !== ''">
				{{ captionError }}
			</div>
		</template>

		<!-- button -->
		<my-button
			v-if="isButton"
			@trigger="triggerButton(false)"
			@trigger-middle="triggerButton(true)"
			:active="!isReadonly"
			:caption
			:imageBase64="iconId ? srcBase64(iconIdMap[iconId].file) : ''"
		/>

		<!-- header -->
		<div class="header-label" v-if="isHeader">
			<div class="heading"
				v-if="!field.richtext"
				:class="'size'+field.size"
			>
				<img v-if="iconId" :src="srcBase64(iconIdMap[iconId].file)" />
				{{ caption }}
			</div>
			<div class="richtext" v-if="field.richtext" v-html="caption" />
		</div>

		<!-- container children -->
		<my-field
			v-if="isContainer"
			v-for="f in field.fields"
			@clipboard="$emit('clipboard')"
			@executeFunction="(...args) => $emit('executeFunction',...args)"
			@open-doc="(...args) => $emit('open-doc',...args)"
			@open-form="(...args) => $emit('open-form',...args)"
			@set-counter="(...args) => $emit('set-counter',...args)"
			@set-form-args="(...args) => $emit('set-form-args',...args)"
			@set-index-record-ids="(...args) => $emit('set-index-record-ids',...args)"
			@set-touched="(...args) => $emit('set-touched',...args)"
			@set-valid="(...args) => $emit('set-valid',...args)"
			@set-value="(...args) => $emit('set-value',...args)"
			:isBulkUpdate
			:entityIdMapEffect
			:favoriteId
			:field="f"
			:fieldIdsChanged
			:fieldIdsInvalid
			:fieldIdsTouched
			:fieldIdMapOverwrite
			:fieldIdMapOptions
			:fieldIdMapProcessed
			:formBadSave
			:formBlockInputs
			:formIsEmbedded
			:formLoading
			:flexDirParent="field.direction"
			:isAloneInForm
			:joinsIndexMap
			:key="f.id"
			:moduleId
			:parentIsCounting
			:parentIsHidden="isHidden"
			:values
			:variableIdMapLocal
		/>
	</div>`,
	props: {
		entityIdMapEffect: { type: Object, required: false, default: () => { return {} } }, // overwritten states
		favoriteId: { required: false, default: null },
		field: { type: Object, required: true },
		fieldIdsChanged: { type: Array, required: false, default: () => { return [] } },
		fieldIdsInvalid: { type: Array, required: false, default: () => { return [] } },
		fieldIdsTouched: { type: Array, required: false, default: () => { return [] } },
		fieldIdMapOverwrite: { type: Object, required: true }, // overwrites for field meta (title, order in parent, error message, map coordinates, ...)
		fieldIdMapOptions: { type: Object, required: true }, // login field options (list column sort order, file input view mode, Gantt view, ...)
		fieldIdMapProcessed: { type: Object, required: true }, // processed data (choices, columns, filters, map data layers)
		formBadSave: { type: Boolean, required: true }, // attempted save with invalid inputs
		formBlockInputs: { type: Boolean, required: true },
		formIsEmbedded: { type: Boolean, required: true }, // parent form is embedded (pop-up, inline, widget)
		formLoading: { type: Boolean, required: true }, // form is currently loading
		flexDirParent: { type: String, required: true }, // flex direction (row/column) of parent
		isAloneInForm: { type: Boolean, required: true }, // parent form contains only this field
		isAloneInTab: { type: Boolean, required: false, default: false }, // parent tab only contains this field
		isBulkUpdate: { type: Boolean, required: false, default: false }, // form is in bulk update mode
		joinsIndexMap: { type: Object, required: true },
		logViewer: { type: Boolean, required: false, default: false }, // is part of log viewer
		moduleId: { type: String, required: true },
		parentIsCounting: { type: Boolean, required: false, default: false }, // field parent is counting records (tab counter)
		parentIsHidden: { type: Boolean, required: false, default: false }, // field parent has its content hidden (tab/container)
		values: { type: Object, required: true },
		variableIdMapLocal: { type: Object, required: true } // variable values by ID (variables assigned to form)
	},
	emits: [
		'clipboard', 'executeFunction', 'open-doc', 'open-form', 'set-form-args',
		'set-counter', 'set-index-record-ids', 'set-touched', 'set-valid', 'set-value'
	],
	data() {
		return {
			dropdownShow: false,
			popUpFormInline: null, // inline form for some field types (list)
			regconfigInput: '',
			showPassword: false,   // for password fields

			// tabs field
			tabLayoutCheckTimer: null,
			tabLayoutElements: [],               // elements that are shown, based on available space
			tabLayoutElementsAvailableInOrder: [ // elements that can be shown, in order of priority
				'count', 'label', 'icon'
			],
			tabIndexFieldIdMapCounter: {}, // tabs only: counter (by tab index + field ID) of child values (like combined list row counts)
			tabIndexShow: 0,               // tabs only: which tab is shown
			tabsCollabsed: false
		};
	},
	watch: {
		isValid: { // inform parent form about field validity
			handler(v) { this.$emit('set-valid', v, this.field.id); },
			immediate: true
		},
		tabIndexesHidden: {
			handler(v) {
				if (this.isTabs && v.includes(this.tabIndexShow))
					this.setTabToValid();
			},
			immediate: true
		}
	},
	computed: {
		// field value for data attribute
		value: {
			get() {
				if (!this.isData) return false;

				if (this.isVariable)
					return this.variable === false ? null : this.variableValueGet(this.variable.id, this.variableIdMapLocal);

				// if only alt attribute is set, field still needs primary attribute value (form log)
				if (this.values[this.fieldAttributeId] === undefined)
					return null;

				return this.values[this.fieldAttributeId];
			},
			set(val, valOld) {
				this.setValue(val, valOld, this.fieldAttributeId, false);
			}
		},

		// field value for alternative data attribute (not available for variables)
		valueAlt: {
			get() {
				if (!this.isData) return false;
				if (this.isVariable) return false;

				// if only primary attribute is set, field still needs alt attribute value (form log)
				return this.values[this.fieldAttributeIdAlt] !== undefined
					? this.values[this.fieldAttributeIdAlt] : null;
			},
			set(val, valOld) {
				if (this.fieldAttributeIdAlt !== false)
					this.setValue(val, valOld, this.fieldAttributeIdAlt, false);
			}
		},

		caption: s => {
			let out = '';
			if (s.fieldIdMapOverwrite.caption[s.field.id] !== undefined) {
				out = s.fieldIdMapOverwrite.caption[s.field.id];
			}
			else {
				const title = s.getCaption('fieldTitle', s.moduleId, s.field.id, s.field.captions);
				if (title !== '') {
					out = title;
				}
				else if (s.attribute) {
					out = s.getCaption('attributeTitle', s.moduleId, s.attribute.id, s.attribute.captions, s.attribute.name);
				}
			}
			return s.isRequired ? `${out}*` : out;
		},
		captionError: s => {
			if (s.customErr !== null) return s.customErr; // custom error is always shown
			if (!s.showInvalid) return '';

			if (!s.isValidMin) {
				if (s.isString) return s.capGen.inputShort.replace('{MIN}', s.field.min);
				if (s.isFiles) return s.capGen.inputTooFewFiles;
				return s.capGen.inputSmall.replace('{MIN}', s.field.min);
			}
			if (!s.isValidMax) {
				if (s.isString) {
					if (s.field.max !== null) return s.capGen.inputLong.replace('{MAX}', s.field.max);
					if (s.attribute !== false) return s.capGen.inputLong.replace('{MAX}', s.attribute.length);
					return s.capGen.inputInvalid;
				}
				if (s.isFiles) return s.capGen.inputTooManyFiles;
				return s.capGen.inputLarge.replace('{MAX}', s.field.max);
			}

			if (s.isDecimal) return s.capGen.inputDecimal;
			if (!s.isValidValue) return s.capGen.inputInvalid; // generic error
			return '';
		},
		captionHelp: s => s.getLineBreaksParsedToHtml(s.getCaption('fieldHelp', s.moduleId, s.field.id, s.field.captions)),
		domClass: s => {
			const out = [];
			if (s.isHidden) out.push('hidden');
			if (s.isIframe) out.push('iframe');
			if (s.isReadonly) out.push('readonly');
			if (s.isRichtext) out.push('richtext');

			for (const flag of s.field.flags) out.push(`flag-${flag}`);
			if (s.isHeader && s.field.richtext) out.push('headerRichtext');
			if (s.isContainer) out.push('container', s.field.direction);

			if (s.flexDirParent === 'column' && (s.isHeader || s.isLineSingle))
				out.push('noGrow');

			return out;
		},
		domStyle: s => {
			const out = [];
			if (s.isContainer) {
				out.push(s.getFlexStyle(
					s.flexDirParent, s.field.justifyContent, s.field.alignItems,
					s.field.alignContent, s.field.wrap, s.field.grow, s.field.shrink,
					s.field.basis, s.field.perMax, s.field.perMin));
			}
			if (s.fieldIdMapOverwrite.order[s.field.id] !== undefined)
				out.push(`order:${s.fieldIdMapOverwrite.order[s.field.id]}`);

			return out.join(';');
		},
		fieldAttributeId: s => {
			if (!s.isData || s.isVariable) return false;

			const atrIdNm = s.field.attributeIdNm !== undefined ? s.field.attributeIdNm : null;
			return s.getIndexAttributeId(s.field.index, s.field.attributeId, s.field.outsideIn === true, atrIdNm);
		},
		fieldAttributeIdAlt: s => !s.isData || s.isVariable || s.field.attributeIdAlt === null ? false
			: s.getIndexAttributeId(s.field.index, s.field.attributeIdAlt, false, null),
		iconId: s => {
			if (s.field.iconId !== null) return s.field.iconId;

			return s.isData && !s.isVariable && s.attribute.iconId !== null ? s.attribute.iconId : false;
		},
		lineInputType: s => {
			if (s.isMobile && s.isInteger) return 'number';
			return !s.isPassword || s.showPassword ? 'text' : 'password';
		},
		presetValue: s => {
			if (!s.isData) return false;

			const join = s.joinsIndexMap[s.field.index];
			const rel = s.relationIdMap[join.relationId];
			for (const preset of rel.presets) {
				if (s.presetIdMapRecordId[preset.id] !== join.recordId)
					continue;

				for (const value of preset.values) {
					if (value.attributeId === s.attribute.id)
						return value;
				}
			}
			return false;
		},
		regconfigOptions: s => {
			const out = [];
			for (const d of s.searchDictionaries) {
				if ((s.regconfigInput === null || s.regconfigInput === '' || d.includes(s.regconfigInput.toLowerCase())) && d !== 'simple' && s.value !== d && out.length < 10)
					out.push({ id: d, name: d });
			}
			return out;
		},
		relationshipRecordIds: s => {
			if (!s.isData || s.value === null) return [];
			if (!s.isRelationship1N) return [s.value];

			const ids = [];
			for (let i = 0, j = s.value.length; i < j; i++) {
				ids.push(s.value[i]);
			}
			return ids;
		},
		stateFinal: s => {
			// field state has a default value, which can be overwritten by form states
			// hidden:   field is not shown
			// default:  field is shown, data field state is overwritten depending on circumstance
			// optional: data or variable field, input is optional
			// required: data or variable field, input is required
			// readonly: data, button or variable field, input is readonly
			let state = s.field.state;

			// apply form state if available
			if (s.entityIdMapEffect.field[s.field.id]?.state !== undefined)
				state = s.entityIdMapEffect.field[s.field.id].state;

			// overwrites for 'default' state for data fields
			if (s.isData && !s.isVariable && state === 'default') {
				if (!s.inputCanWrite) state = 'readonly';

				if (s.inputCanWrite                          // can write
					&& !s.isBulkUpdate                      // bulk update is always optional
					&& !s.attribute.nullable                // value not optional
					&& !s.isRelationship1N                  // not 0...n partners
					&& (!s.isNew || s.attribute.def === '') // existing record or new one with no defaults
				) state = 'required';
			}

			// readonly overwrite for 'visible' states
			if (state !== 'hidden' && (s.logViewer || (s.formBlockInputs && (s.isData || s.isButton || s.isVariable))))
				state = 'readonly';

			return state;
		},
		tabIndexesHidden: s => {
			if (!s.isTabs) return [];
			const out = [];
			for (let i = 0, j = s.field.tabs.length; i < j; i++) {
				const t = s.field.tabs[i];
				const state = s.entityIdMapEffect.tab[t.id]?.state !== undefined
					? s.entityIdMapEffect.tab[t.id].state : t.state;

				if (state === 'hidden')
					out.push(i);
			}
			return out;
		},
		tabIndexesInvalidFields: s => {
			if (!s.isTabs) return [];
			const hasAnyInvalid = fields => {
				for (const f of fields) {
					switch (f.content) {
						case 'data': if (s.fieldIdsInvalid.includes(f.id)) return true; break;
						case 'container': if (hasAnyInvalid(f.fields)) return true; break;
						case 'tabs': if (f.tabs.some(t => hasAnyInvalid(t.fields))) return true; break;
					}
				}
				return false;
			};
			const out = [];
			for (let i = 0, j = s.field.tabs.length; i < j; i++) {
				if (hasAnyInvalid(s.field.tabs[i].fields))
					out.push(i);
			}
			return out;
		},
		tabIndexesTitle: s => {
			const out = [];
			for (let i = 0, j = s.field.tabs.length; i < j; i++) {
				const tab = s.field.tabs[i];
				out.push(s.getCaption('tabTitle', s.moduleId, tab.id, tab.captions, '-'));

				if (typeof s.tabIndexFieldIdMapCounter[String(i)] === 'undefined'
					|| (s.tabLayoutElements.length !== 0 && !s.tabLayoutElements.includes('count'))) {
					continue;
				}

				// aggregate tab counters
				let ctr = 0;
				for (const fieldId in s.tabIndexFieldIdMapCounter[String(i)]) {
					ctr += s.tabIndexFieldIdMapCounter[String(i)][fieldId];
				}
				out[out.length - 1] += ` (${ctr})`;
			}
			return out;
		},

		// data input states
		inputCanWrite: s => {
			if (!s.isData) return false;
			if (s.isVariable) return true;

			// block access to protected preset value
			if (s.presetValue !== false && s.presetValue.protected)
				return false;

			// check join permissions
			const join = s.joinsIndexMap[s.field.index];
			if (!s.isBulkUpdate) {
				if (s.isNew && !join.recordCreate) return false;
				if (!s.isNew && !join.recordUpdate) return false;
			}

			// check SET(2) permission for attribute
			if (!s.hasAccessToAttribute(s.access, s.field.attributeId,
				s.attributeIdMap[s.field.attributeId].relationId, 2)) {

				return false;
			}

			if (s.isRelationship && s.field.attributeIdNm !== null
				&& !s.hasAccessToAttribute(s.access, s.field.attributeIdNm,
					s.attributeIdMap[s.field.attributeIdNm].relationId, 2)) {

				return false;
			}

			if (!s.isNew || s.isBulkUpdate)
				return true;

			// field attribute relation has no record ID
			// collect relationship chain until source relation
			const indexChain = [join.index];
			for (let index = join.indexFrom; index !== -1; index = s.joinsIndexMap[index].indexFrom) {
				indexChain.push(index);
			}

			// check the chain from the beginning (source relation)
			// does every piece have a valid record ID or does it support creation of one?
			// if a single chain piece is broken, we cannot use this data field
			indexChain.sort();
			let chainBroken = false;
			for (let i = 0, j = indexChain.length; i < j; i++) {

				const relCheck = s.joinsIndexMap[indexChain[i]];
				if (relCheck.recordId === 0 && !relCheck.applyCreate) {
					chainBroken = true;
					break;
				}
			}
			return !chainBroken;
		},

		// bool states
		isLineInput: s => s.isData
			&& !s.isBoolean && !s.isColor
			&& !s.isCode && !s.isDateInput
			&& !s.isDrawing && !s.isFiles
			&& !s.isIframe && !s.isLogin
			&& !s.isSlider && !s.isTextarea
			&& !s.isRegconfig && !s.isRelationship
			&& !s.isRichtext && !s.isUuid
			&& !s.isBarcode && !s.isRating
			&& !s.isDecimal,
		isLineSingle: s => (s.isTabs && s.tabsCollabsed) || (
			s.isData && (
				s.isLineInput || s.isBoolean || s.isDecimal || s.isColor || s.isDateInput || s.isSlider ||
				s.isRating || s.isLogin || s.isRegconfig || s.isUuid || (s.isRelationship && !s.isRelationship1N)
			)
		),
		isValid: s => {
			if (!s.isData || s.isReadonly) return true;
			if (s.value === null) return !s.isRequired;
			if (!s.isValidValue) return false;
			return true;
		},
		isValidMax: s => {
			if (!s.isData || s.isVariable || s.value === null) return true;
			if (s.isDecimal || s.isInteger) return s.field.max === null || s.value <= s.field.max;

			if (s.isString) {
				if (s.field.max !== null) return s.value.length <= s.field.max;        // field max. settings count if set
				if (s.attribute !== false && s.attribute.length !== 0) return s.value.length <= s.attribute.length; // attribute length as fallback
				return true;
			}

			if (s.isFiles)
				return s.field.max === null || (typeof s.value.fileCount !== 'undefined' ? s.value.fileCount <= s.field.max : s.value.length <= s.field.max);

			return true;
		},
		isValidMin: s => {
			if (!s.isData || s.isVariable || s.value === null || s.field.min === null) return true;
			if (s.isDecimal || s.isInteger) return s.value >= s.field.min;
			if (s.isString) return s.value.length >= s.field.min;

			if (s.isFiles) return typeof s.value.fileCount !== 'undefined'
				? s.value.fileCount >= s.field.min : s.value.length >= s.field.min;

			return true;
		},
		isValidValue: s => {
			if (!s.isData) return true;
			if (s.customErr !== null) return false;
			if (s.inputRegex !== null && !s.inputRegex.test(s.value)) return false;

			if (typeof s.value === 'string') {
				if (s.isDecimal && !/^-?\d+[\.\,]?\d*$/.test(s.value)) return false;
				if (s.isInteger && !/^-?\d+$/.test(s.value)) return false;
			}

			if (s.isUuid && !/^[0-9a-f]{8}\-[0-9a-f]{4}\-[0-9a-f]{4}\-[0-9a-f]{4}\-[0-9a-f]{12}$/i.test(s.value))
				return false;

			return s.isValidMin && s.isValidMax;
		},

		// simple
		appResized: s => s.$store.getters.appResized,
		attribute: s => s.isData && !s.isVariable ? s.attributeIdMap[s.field.attributeId] : false,
		collectionIdMapIndexes: s => s.$root.getOrFallback(s.loginOptions, 'collectionIdMapIndexes', {}),
		content: s => s.isVariable ? 'data' : s.field.content,
		contentData: s => s.isData && !s.isVariable ? s.attribute.content : s.variable.content,
		contentUse: s => s.isData && !s.isVariable ? s.attribute.contentUse : s.variable.contentUse,
		customErr: s => s.fieldIdMapOverwrite.error[s.field.id] ?? null,
		dataOptions: s => s.entityIdMapEffect.field[s.field.id] ?? 0,
		dateTimeUseMonthView: s => s.isDatetime && s.$root.getOrFallback(s.loginOptions, 'dateTimeUseMonthView', false),
		inputRegex: s => !s.isData || s.isVariable || s.field.regexCheck === null ? null : new RegExp(s.field.regexCheck),
		link: s => !s.isData ? false : s.getLinkMeta(s.field.display, s.value),
		loginOptions: s => s.fieldIdMapOptions[s.field.id] ?? {},
		query: s => s.getFieldHasQuery(s.field) && s.field.query !== null ? s.field.query : s.getTemplateQuery(),
		showInvalid: s => !s.isValid && (s.formBadSave || s.isTouched),
		variable: s => (!s.isVariable || s.field.variableId === null) ? false : s.variableIdMap[s.field.variableId],

		// processed states
		choices: s => s.fieldIdMapProcessed.choices[s.field.id] ?? [],
		columns: s => s.fieldIdMapProcessed.columns[s.field.id] ?? [],
		filters: s => s.fieldIdMapProcessed.filters[s.field.id] ?? [],
		filtersInput: s => s.fieldIdMapProcessed.filtersInput[s.field.id] ?? [],
		layerFilters: s => s.fieldIdMapProcessed.layerFilters[s.field.id] ?? {},

		// bool states
		isActive: s => (!s.isMobile || s.field.onMobile) && (!s.isVariable || s.field.variableId !== null),
		isAlone: s => s.isAloneInForm || s.isAloneInTab,
		isBarcode: s => s.isData && s.contentUse.includes('barcode'),
		isButton: s => s.content === 'button',
		isCalendar: s => s.content === 'calendar',
		isChart: s => s.content === 'chart',
		isCode: s => s.isData && s.contentUse === 'code',
		isContainer: s => s.content === 'container',
		isData: s => s.content === 'data',
		isEncrypted: s => s.isData && s.attribute.encrypted,
		isNew: s => s.isData && !s.isVariable && s.joinsIndexMap[s.field.index].recordId === 0,
		isBoolean: s => s.isData && s.isAttributeBoolean(s.contentData),
		isClipboard: s => s.isData && !s.isFiles && !s.isRelationship && s.field.flags.includes('clipboard'),
		isColor: s => s.isData && s.contentUse === 'color',
		isDate: s => s.isData && s.contentUse === 'date',
		isDatetime: s => s.isData && s.contentUse === 'datetime',
		isDateInput: s => s.isData && s.isDatetime || s.isDate || s.isTime,
		isDateRange: s => s.isDateInput && !s.isVariable && s.field.attributeIdAlt !== null,
		isDecimal: s => s.isData && s.isAttributeDecimal(s.contentData),
		isDrawing: s => s.isData && s.contentUse === 'drawing',
		isFiles: s => s.isData && s.isAttributeFiles(s.contentData),
		isHeader: s => s.content === 'header',
		isHidden: s => s.stateFinal === 'hidden' || s.parentIsHidden,
		isIframe: s => s.isData && s.contentUse === 'iframe',
		isInteger: s => s.isData && s.isAttributeInteger(s.contentData),
		isKanban: s => s.content === 'kanban',
		isList: s => s.content === 'list',
		isLogin: s => s.isData && s.field.display === 'login',
		isMap: s => s.content === 'map',
		isMonospace: s => s.field.flags.includes('monospace'),
		isMultiline: s => s.isChart || s.isKanban || s.isCalendar || s.isTabs || s.isMap || s.isList ||
			s.isDrawing || s.isFiles || s.isBarcode || s.isCode || s.isTextarea || s.isRichtext || s.isRelationshipFlow,
		isPassword: s => s.isData && s.field.display === 'password',
		isRating: s => s.isData && s.field.display === 'rating',
		isReadonly: s => s.stateFinal === 'readonly',
		isRelationship: s => s.isData && s.isAttributeRelationship(s.contentData),
		isRelationship1N: s => s.isRelationship && (s.contentData === '1:n' || (s.field.outsideIn === true && s.contentData === 'n:1')),
		isRelationshipFlow: s => s.isRelationship && s.field.flags.includes('relFlow'),
		isRegconfig: s => s.isData && s.isAttributeRegconfig(s.contentData),
		isRequired: s => s.stateFinal === 'required',
		isRichtext: s => s.isData && s.contentUse === 'richtext',
		isSlider: s => s.isData && s.field.display === 'slider',
		isString: s => s.isData && s.isAttributeString(s.contentData),
		isTabs: s => s.content === 'tabs',
		isTabsSingle: s => s.isTabs && s.field.tabs.length - 1 === s.tabIndexesHidden.length,
		isTextarea: s => s.isData && s.contentUse === 'textarea',
		isTime: s => s.isData && s.contentUse === 'time',
		isTouched: s => s.fieldIdsTouched.includes(s.field.id),
		isVariable: s => s.field.content === 'variable',
		isWithAction: s => (s.isWithActionHelp || s.isWithActionClipboard || s.isWithActionLink || s.isWithActionPassword)
			&& (s.isRelationshipFlow || s.isLineInput || s.isDecimal || s.isBoolean || s.isTextarea || s.isSlider),
		isWithActionClipboard: s => s.isClipboard && !s.isFiles && !s.isIframe && !s.isBarcode && !s.isRichtext,
		isWithActionHelp: s => s.isWithHelp,
		isWithActionLink: s => s.link !== false,
		isWithActionPassword: s => s.isPassword,
		isWithCaption: s => !s.isKanban && !s.isCalendar && !s.isAlone && s.caption !== '',
		isWithIcon: s => s.iconId && s.isData && !s.isRelationship && !s.isDrawing && !s.isFiles && !s.isTextarea && !s.isRichtext && !s.isRating && !s.isBarcode && !s.isIframe,
		isWithHelp: s => s.captionHelp !== '',
		isUuid: s => s.isData && s.isAttributeUuid(s.contentData),

		// stores
		relationIdMap: s => s.$store.getters['schema/relationIdMap'],
		attributeIdMap: s => s.$store.getters['schema/attributeIdMap'],
		iconIdMap: s => s.$store.getters['schema/iconIdMap'],
		presetIdMapRecordId: s => s.$store.getters['schema/presetIdMapRecordId'],
		variableIdMap: s => s.$store.getters['schema/variableIdMap'],
		access: s => s.$store.getters.access,
		capApp: s => s.$store.getters.captions.form,
		capGen: s => s.$store.getters.captions.generic,
		isMobile: s => s.$store.getters.isMobile,
		isNoAuth: s => s.$store.getters.isNoAuth,
		searchDictionaries: s => s.$store.getters.searchDictionaries,
		settings: s => s.$store.getters.settings
	},
	mounted() {
		if (this.isTabs) {
			this.tabsCollabsed = this.settings.collapseRemember
				? this.$root.getOrFallback(this.loginOptions, 'tabsCollabsed', this.field.collapseDefault)
				: this.field.collapseDefault;

			this.setTabToValid();
			this.resized();
			this.$watch('appResized', this.resized);
			this.$watch('isHidden', this.resized);
		}
	},
	methods: {
		// externals
		getCaption,
		getFieldHasQuery,
		getFlexStyle,
		getFormPopUpConfig,
		getIndexAttributeId,
		getLineBreaksParsedToHtml,
		getLinkMeta,
		getTemplateQuery,
		hasAccessToAttribute,
		isAttributeBoolean,
		isAttributeDecimal,
		isAttributeFiles,
		isAttributeInteger,
		isAttributeRelationship,
		isAttributeRegconfig,
		isAttributeString,
		isAttributeUuid,
		layoutSettleSpace,
		openLink,
		setGetterArgs,
		srcBase64,
		variableValueGet,
		variableValueSet,

		// presentation
		getTabClasses(tabIndex) {
			if (!this.isTabs) return {};
			const active = tabIndex === this.tabIndexShow;
			const fields = this.field.tabs[tabIndex].fields;
			const oneField = fields.length === 1 ? fields[0] : false;
			let readonly = false;
			let drawing = false;
			let files = false;
			let richtext = false;

			if (oneField && typeof this.$refs[`tabField_${oneField.id}`] !== 'undefined')
				readonly = this.$refs[`tabField_${oneField.id}`]['0'].isReadonly;

			if (oneField && oneField.content === 'data') {
				const atr = this.attributeIdMap[oneField.attributeId];
				drawing = atr.contentUse === 'drawing';
				richtext = atr.contentUse === 'richtext';
				files = atr.content === 'files';
			}

			return {
				active: tabIndex === this.tabIndexShow && !this.tabsCollabsed,
				clickable: !this.isTabsSingle || this.field.collapseAllow,
				collapsed: this.tabsCollabsed,
				inputBg: active && oneField && !files && !drawing && !richtext && oneField.content === 'data',
				grow: this.isMobile,
				readonly: active && oneField && readonly,
				single: this.isTabsSingle
			};
		},
		resized() {
			if (this.isTabs) {
				if (this.tabLayoutCheckTimer !== null)
					clearTimeout(this.tabLayoutCheckTimer);

				this.tabLayoutCheckTimer = setTimeout(() => {
					this.tabLayoutElements = JSON.parse(JSON.stringify(this.tabLayoutElementsAvailableInOrder));

					if (!this.isTabsSingle)
						this.$nextTick(() => this.layoutSettleSpace(this.tabLayoutElements, this.$refs.tabsEmpty));
				}, 200);
			}
		},

		// actions
		columnAction(c, row, middleClick) {
			if (c.action === null)
				return;

			if (c.action.openDoc !== null && row.indexRecordIds[c.action.openDoc.relationIndexOpen] !== undefined) {
				this.openDoc(row.indexRecordIds[c.action.openDoc.relationIndexOpen], c.action.openDoc);
			}
			if (c.action.openForm !== null) {
				this.openForm([row], [], middleClick, null, c.action.openForm);
			}
			if (c.action.jsFunctionId !== null) {
				const argValues = [];
				for (const a of c.action.arguments) {
					if (a.joinIndexRecordId !== null)
						argValues.push(row.indexRecordIds[a.joinIndexRecordId] ?? null);
				}
				this.$emit('executeFunction', c.action.jsFunctionId, argValues);
			}
		},
		copyToClipboard() {
			const value = !this.isBarcode || this.value === null
				? this.value
				: JSON.parse(this.value).text;

			navigator.clipboard.writeText(value);
			this.$emit('clipboard');
		},
		closeInline() {
			this.popUpFormInline = null;
		},
		openDoc(recordId, openDocOverwrite) {
			// set defaults
			if (recordId === undefined) recordId = null;
			if (openDocOverwrite === undefined) openDocOverwrite = null;

			const openDoc = openDocOverwrite !== null ? openDocOverwrite : this.field.openDoc;
			this.$emit('open-doc', recordId, openDoc);
		},
		openForm(rows, getterArgs, newTab, openFormContext, openFormOverwrite) {
			// set defaults
			if (rows === undefined) rows = [];
			if (getterArgs === undefined) getterArgs = [];
			if (newTab === undefined) newTab = false;
			if (openFormContext === undefined) openFormContext = null;
			if (openFormOverwrite === undefined) openFormOverwrite = null;

			// apply open form settings
			// most open form actions use field definitions, ie. open record from list, calender, Gantt field, etc. (bulk records in list fields as well)
			// some open form actions are executed from nested children (currently: column actions) with their own open form definitions
			const openForm = openFormOverwrite !== null
				? openFormOverwrite
				: JSON.parse(JSON.stringify(openFormContext === 'bulk' ? this.field.openFormBulk : this.field.openForm));

			// find record(s) to open
			const recordIds = [];
			for (const row of rows) {
				const id = row.indexRecordIds[openForm.relationIndexOpen];

				if (id !== undefined && id !== null)
					recordIds.push(id);
			}

			// apply relationship default attribute value via getter
			// apply for existing records also, default values are needed for parent reference when clicking 'new' after opening existing record
			if (openForm.attributeIdApply !== null
				&& this.joinsIndexMap[openForm.relationIndexApply] !== undefined
				&& this.joinsIndexMap[openForm.relationIndexApply].recordId !== 0) {

				const atrId = openForm.attributeIdApply;
				const recordId = this.joinsIndexMap[openForm.relationIndexApply].recordId;

				getterArgs = this.setGetterArgs(getterArgs, 'attributes', `${atrId}_${recordId}`);
			}

			// pop-up inline form (only inside non-inputs fields) and never on mobile
			// pop-up float forms are sent upwards to the parent form to deal with
			if (openForm.popUpType === 'inline' && !this.isMobile && !newTab) {
				this.popUpFormInline = this.getFormPopUpConfig(recordIds, openForm, getterArgs, 'attributes');
				return;
			}
			this.$emit('open-form', recordIds, openForm, getterArgs, newTab, this.field.id);
		},
		relationshipRecordsSelected(recordIds, isOriginal) {
			let v;
			if (isOriginal) v = recordIds;
			else if (recordIds === null) v = null;
			else if (!this.isRelationship1N) v = recordIds[0];
			else if (this.value === null) v = recordIds;
			else v = this.value.concat(recordIds);

			this.setValue(v, this.value, this.fieldAttributeId, isOriginal);
		},
		relationshipRecordRemoved(recordId) {
			if (!this.isRelationship1N) {
				this.value = null;
				return;
			}
			const valueNew = [];
			for (let i = 0, j = this.value.length; i < j; i++) {
				if (this.value[i] !== recordId)
					valueNew.push(this.value[i]);
			}
			this.value = valueNew.length !== 0 ? valueNew : null;
		},
		setColumnIdsByUser(ids) {
			this.setLoginOption('columnIdsByUser', ids);
		},
		setCollectionIndexes(collectionId, indexes) {
			const v = JSON.parse(JSON.stringify(this.collectionIdMapIndexes));
			v[collectionId] = indexes;
			this.setLoginOption('collectionIdMapIndexes', v);
		},
		setLoginOption(name, value) {
			this.$store.commit('local/loginOption', {
				favoriteId: this.favoriteId,
				fieldId: this.field.id,
				isMobile: this.isMobile,
				isNoAuth: this.isNoAuth,
				name: name,
				value: value
			});
		},
		setTab(tabIndex) {
			if (this.settings.tabRemember)
				this.setLoginOption('tabIndex', tabIndex);

			if (this.tabIndexShow === tabIndex && this.field.collapseAllow && this.tabsCollabsed === false)
				return this.setTagsCollapsed(true);

			this.tabIndexShow = tabIndex;
			this.setTagsCollapsed(false);
		},
		setTabCounter(tabIndex, fieldId, value) {
			if (!this.field.tabs[tabIndex].contentCounter)
				return;

			if (this.tabIndexFieldIdMapCounter[String(tabIndex)] === undefined)
				this.tabIndexFieldIdMapCounter[String(tabIndex)] = {};

			this.tabIndexFieldIdMapCounter[String(tabIndex)][fieldId] = value;
		},
		setTabToValid() {
			// set tab to valid one, either last remembered or first valid
			if (this.settings.tabRemember) {
				const tabIndex = this.$root.getOrFallback(this.loginOptions, 'tabIndex', 0);
				if (this.field.tabs.length > tabIndex && !this.tabIndexesHidden.includes(tabIndex)) {
					this.tabIndexShow = tabIndex;
					return;
				}
			}
			for (let i = 0, j = this.field.tabs.length; i < j; i++) {
				if (!this.tabIndexesHidden.includes(i)) {
					this.tabIndexShow = i;
					return;
				}
			}
		},
		setTagsCollapsed(state) {
			if (this.settings.collapseRemember)
				this.setLoginOption('tabsCollabsed', state);

			this.tabsCollabsed = state;
		},
		setValue(val, valOld, indexAttributeId, isOriginal) {
			// clean inputs
			if (val !== null && typeof val === 'string') {
				if (val === '') {
					val = null;
				}
				else if (this.isInteger && /^\-?\d+$/.test(val)) {
					val = parseInt(val, 10);
				}
				else if (this.isDecimal) {
					val = val.replace(',', '.');
				}
			}

			if (!this.isVariable) {
				// regular field, send changes up to the form
				this.$emit('set-value', indexAttributeId, val, isOriginal, true, this.field.id);
			} else {
				// variable field, send changes to the variable
				if (!isOriginal && !this.isTouched && val !== valOld)
					this.$emit('set-touched', this.field.id);

				this.variableValueSet(this.variable.id, val, this.variableIdMapLocal);
			}

			// on field value change, execute registered function
			if (!isOriginal && this.field.jsFunctionId !== null)
				this.$emit('executeFunction', this.field.jsFunctionId, []);
		},
		showHelp() {
			this.$store.commit('dialog', { captionBody: this.captionHelp, captionTop: this.capGen.contextHelp, image: 'question.png', });
		},
		triggerButton(middleClick) {
			if (this.field.openDoc !== null)
				this.openDoc(null, null);

			if (this.field.openForm !== null)
				this.openForm([], [], middleClick, null, null);

			if (this.field.jsFunctionId !== null)
				this.$emit('executeFunction', this.field.jsFunctionId, []);
		}
	}
};
