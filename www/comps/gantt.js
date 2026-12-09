import MyForm from './form.js';
import MyInputCollection from './inputCollection.js';

import { isAttributeFiles } from './shared/attribute.js';
import { checkDataOptions, colorAdjustBg, colorMakeContrastFont } from './shared/generic.js';
import srcBase64Icon from './shared/image.js';
import { getCaption } from './shared/language.js';
import {
	fillRelationRecordIds, getQueryExpressions, getQueryExpressionsDateRange,
	getQueryFiltersDateRange, getRelationsJoined
} from './shared/query.js';
import { routeChangeFieldReload, routeParseParams } from './shared/router.js';
import {
	getDateAtUtcZero, getDateFormat, getDateFromUnix, getDateShifted,
	getUnixFromDate, getUnixShifted, isUnixUtcZero
} from './shared/time.js';

export { MyGantt as default };

const MyGanttLineRecord = {
	name: 'my-gantt-line-record',
	template:
		`<div class="gantt-line-record"
		@click.ctrl.exact="clickRecord(true)"
		@click.left.exact="clickRecord(false)"
		@click.middle.exact="clickRecord(true)"
		:style="style"
	>
		<div class="record-values"
			:class="{ clickable:hasUpdate, start:date0 >= date0Range, end:date1 <= date1Range }"
			:style="styleBg"
		>
			<template v-for="(v,i) in values">
				<my-value-rich class="context-calendar-gantt"
					v-if="!indexesHidden.includes(i) && v !== null"
					@trigger="$emit('clickColumn',columns[i],row,false)"
					@triggerMiddle="$emit('clickColumn',columns[i],row,true)"
					:attributeId="columns[i].attributeId"
					:basis="columns[i].basis"
					:bold="columns[i].flags.bold"
					:boolAtrIcon="columns[i].flags.boolAtrIcon"
					:display="columns[i].display"
					:iconIdAction="columns[i].iconIdAction"
					:italic="columns[i].flags.italic"
					:key="i"
					:length="columns[i].length"
					:monospace="columns[i].flags.monospace"
					:noShrink="columns[i].flags.noShrink"
					:noThousandsSep="columns[i].flags.noThousandsSep"
					:value="v"
					:valueContent="columns[i].value.content"
					:valueLength="columns[i].value.length"
					:valueLengthFract="columns[i].value.lengthFract"
				/>
			</template>
		</div>
	</div>`,
	props: {
		color: { required: true },
		columns: { type: Array, required: true },
		date0: { type: Date, required: true }, // start date of record
		date0Range: { type: Date, required: true }, // start date of gantt range
		date1: { type: Date, required: true }, // end date of record
		date1Range: { type: Date, required: true }, // end date of gantt range
		hasUpdate: { type: Boolean, required: true },
		indexesHidden: { type: Array, required: true }, // hidden column indexes (either it is hidden or used as Gantt group)
		isDateBased: { type: Boolean, required: true },
		pxLine: { type: Number, required: true }, // total length in pixels of 1 Gantt line
		row: { type: Object, required: true },
		values: { type: Array, required: true }
	},
	emits: ['clickColumn', 'clickRecord'],
	computed: {
		style: s => {
			let d0 = new Date(s.date0.getTime());
			let d1 = new Date(s.date1.getTime());

			// limit record date to gantt presentation range
			if (s.date0Range > d0) d0 = s.date0Range;
			if (s.date1Range < d1) d1 = s.date1Range;

			// calculate width and offset to gantt start
			const secLine = (s.date1Range - s.date0Range) / 1000;
			let secOffset = (d0 - s.date0Range) / 1000;
			const secWidth = (d1 - d0) / 1000;

			// correction for DST change in day mode
			if (s.isDateBased) {
				const secDst0 = s.date0Range.getTimezoneOffset() * 60;
				const secDst1 = d0.getTimezoneOffset() * 60;
				secOffset += secDst0 - secDst1;
			}

			// width in px = factor of width (seconds of record / seconds of line) * total pixels of line
			const pxOffset = secOffset / secLine * s.pxLine;
			const pxWidth = secWidth / secLine * s.pxLine;

			if (pxWidth < 1)
				return 'display:none';

			// max-width is overwritten by CSS if hovered over (show full entry)
			return [`min-width:${pxWidth}px`, `max-width:${pxWidth}px`, `left:${pxOffset}px`].join(';');
		},
		styleBg: s => {
			if (s.color === null) return '';
			const colorBg = s.colorAdjustBg(s.color);
			const colorFont = s.colorMakeContrastFont(colorBg);
			return `background-color:${colorBg};color:${colorFont};`
		}
	},
	methods: {
		// externals
		colorAdjustBg,
		colorMakeContrastFont,

		// actions
		clickRecord(middleClick) {
			if (this.hasUpdate)
				this.$emit('clickRecord', this.row, middleClick);
		}
	}
};

const MyGanttLine = {
	name: 'my-gantt-line',
	components: { MyGanttLineRecord },
	template: `<div class="gantt-line">
		<my-gantt-line-record
			v-for="(r,i) in records"
			@clickColumn="(...args) => $emit('clickColumn',...args)"
			@clickRecord="(...args) => $emit('clickRecord',...args)"
			:color="r.color"
			:columns
			:date0="r.date0"
			:date0Range
			:date1="r.date1"
			:date1Range
			:hasUpdate
			:indexesHidden
			:isDateBased
			:pxLine
			:key="i+'_'+r.row.indexRecordIds['0']"
			:row="r.row"
			:values="r.values"
		/>
	</div>`,
	props: {
		columns: { type: Array, required: true },
		indexesHidden: { type: Array, required: true },
		date0Range: { type: Date, required: true },
		date1Range: { type: Date, required: true },
		hasUpdate: { type: Boolean, required: true },
		isDateBased: { type: Boolean, required: true },
		pxLine: { type: Number, required: true },
		records: { type: Array, required: true }
	},
	emits: ['clickColumn', 'clickRecord']
};

const MyGantt = {
	name: 'my-gantt',
	components: {
		MyGanttLine,
		MyInputCollection
	},
	template: `<div class="gantt-wrap" :class="{ isSingleField:isSingleField }" v-if="ready">

		<!-- header -->
		<div class="top lower">

			<!-- keep div for flex layout -->
			<div class="area nowrap">
				<my-button image="new.png"
					v-if="hasCreate"
					@trigger="$emit('openForm',[],[],false)"
					@trigger-middle="$emit('openForm',[],[],true)"
					:caption="capGen.button.new"
					:captionTitle="capGen.button.newHint"
				/>
				<my-button
					@trigger="$emit('setLoginOption','ganttShowGroupLabels',!showGroupLabels)"
					:caption="!isMobile ? capApp.button.ganttShowLabels : ''"
					:captionTitle="capApp.button.ganttShowLabelsHint"
					:image="showGroupLabels ? 'visible1.png' : 'visible0.png'"
				/>
			</div>

			<div class="area nowrap">
				<img class="icon"
					v-if="iconId !== null"
					:src="srcBase64Icon(iconId)"
				/>
				<my-button image="pagePrev.png"
					@trigger="pageChange(-1)"
					:naked="true"
				/>

				<div class="date-range-label">
					{{ dateRangeLabel }}
				</div>

				<my-button image="pageNext.png"
					@trigger="pageChange(1)"
					:naked="true"
				/>
			</div>

			<div class="area nowrap default-inputs">
				<my-button image="refresh.png"
					@trigger="get"
					:captionTitle="capGen.button.refresh"
					:naked="true"
				/>

				<select class="auto"
					v-if="stepTypesShown !== null && stepTypesShown.length > 1"
					@input="$emit('setLoginOption', 'ganttStepType', $event.target.value)"
					:value="stepType"
				>
					<option v-for="t in dateSteps.filter(v => stepTypesShown.includes(v))" :value="t">
						{{ capGen.dateSteps[t] }}
					</option>
				</select>

				<my-button image="search.png"
					v-if="!isMobile"
					@trigger="$emit('setLoginOption','ganttStepZoom',stepZoomDefault)"
					:active="stepZoom !== stepZoomDefault"
					:captionTitle="capGen.button.zoomReset"
					:naked="true"
				/>

				<input class="zoom-factor clickable" type="range"
					v-if="!isMobile"
					@change="$emit('setLoginOption','ganttStepZoom',parseInt($event.target.value))"
					:max="stepZoomMax"
					:min="stepZoomMin"
					:value="stepZoom"
				/>

				<my-input-collection class="selector"
					v-for="c in collections"
					@update:modelValue="$emit('setCollectionIndexes',c.collectionId,$event)"
					:collectionId="c.collectionId"
					:columnIdDisplay="c.columnIdDisplay"
					:key="c.collectionId"
					:modelValue="collectionIdMapIndexes[c.collectionId]"
					:multiValue="c.flags.includes('multiValue')"
					:previewCount="isMobile ? 0 : 2"
				/>

				<select class="selector"
					v-if="hasChoices"
					:value="choiceId"
					@change="$emit('setLoginOption','choiceId',$event.target.value)"
				>
					<option v-for="c in choices" :value="c.id">
						{{ getCaption('queryChoiceTitle',moduleId,c.id,c.captions,c.name) }}
					</option>
				</select>

				<my-button image="calendarDot.png"
					@trigger="scrollToNow"
					:caption="!isMobile ? capApp.now : ''"
					:captionTitle="capApp.nowHint"
				/>
			</div>
		</div>

		<!-- gantt content -->
		<div class="gantt">
			<div class="gantt-content">
				<div class="gantt-header">
					<div class="gantt-header-labels" v-if="showGroupLabels" :style="styleGroupLabel">
						<my-button image="remove.png" @trigger="groupWidthSet(false)" :active="groupWidth > groupWidthMin" :naked="true" />
						<my-button image="add.png"    @trigger="groupWidthSet(true)"  :naked="true" />
					</div>
					<div class="gantt-header-dates">

						<!-- header meta line: shows groupings of step entities (hours->days, days->months, months->years, quarters->years, half-years->years) -->
						<div class="gantt-header-dates-upper">
							<div class="gantt-header-item"
								v-for="i in headerItemsMeta"
								:style="'width:'+stepPixels*i.steps+'px'"
							>
								{{ displayHeaderMetaItem(i.value) }}
							</div>
						</div>

						<!-- header line: shows step entities (hours, days, ...) -->
						<div class="gantt-header-dates-lower">
							<div class="gantt-header-item lower"
								v-for="i in headerItems"
								@mousedown.left="clickHeaderItem(i.unixTime,true)"
								@mouseover="hoverHeaderItem(i.unixTime)"
								@mouseup.left="clickHeaderItem(i.unixTime,false)"
								:class="{ clickable:hasCreate, selected:i.unixTime >= unixInput0 && i.unixTime <= unixInput1, today:getUnixFromDate(dateStart) === i.unixTime, weekend:i.isWeekend }"
								:style="'width:'+stepPixels+'px'"
							>
								{{ i.caption }}
							</div>
						</div>
					</div>
				</div>
				<div class="gantt-data">
					<div class="gantt-labels" v-if="showGroupLabels" :style="styleGroupLabel">
						<div class="gantt-label"
							v-for="(g,k) in groups"
							:key="k"
							:style="styleLabel(g)"
						>
							<div class="columnBatch" :class="{ vertical:g.vertical }">
								<my-value-rich class="context-calendar-gantt"
									v-for="c in g.columns.filter(v => v.value !== null)"
									@trigger="columnAction(columns[c.index],g.row,false)"
									@triggerMiddle="columnAction(columns[c.index],g.row,true)"
									:attributeId="columns[c.index].attributeId"
									:bold="columns[c.index].flags.bold"
									:boolAtrIcon="columns[c.index].flags.boolAtrIcon"
									:display="columns[c.index].display"
									:iconIdAction="columns[c.index].iconIdAction"
									:italic="columns[c.index].flags.italic"
									:key="c.index"
									:length="columns[c.index].length"
									:monospace="columns[c.index].flags.monospace"
									:noShrink="columns[c.index].flags.noShrink"
									:noThousandsSep="columns[c.index].flags.noThousandsSep"
									:value="c.value"
									:valueContent="columns[c.index].value.content"
									:valueLength="columns[c.index].value.length"
									:valueLengthFract="columns[c.index].value.lengthFract"
								/>
							</div>
						</div>
					</div>
					<div class="gantt-lines" ref="content">

						<div class="gantt-group" v-for="(g,i) in groups">
							<my-gantt-line
								v-for="(l,li) in g.lines"
								@clickColumn="columnAction"
								@clickRecord="(...args) => $emit('openForm',[args[0]],[],args[1])"
								:class="{ 'show-line':li === g.lines.length-1 }"
								:columns
								:date0Range="date0"
								:date1Range="date1"
								:hasUpdate
								:indexesHidden="group0LabelExpressionIndexes"
								:isDateBased
								:pxLine="stepPixels * steps"
								:key="i+'_'+li"
								:style="styleLine"
								:records="l"
							/>
						</div>
						<div class="nothing-there" v-if="isEmpty">
							{{ capGen.nothingThere }}
						</div>
					</div>
				</div>
			</div>

			<!-- inline form -->
			<my-form class="inline"
				v-if="popUpFormInline !== null"
				@close="$emit('closeInline')"
				@record-deleted="get"
				@record-updated="get"
				@records-open="popUpFormInline.recordIds = $event"
				:attributeIdMapDef="popUpFormInline.attributeIdMapDef"
				:formId="popUpFormInline.formId"
				:isPopUp="true"
				:isPopUpFloating="false"
				:moduleId="popUpFormInline.moduleId"
				:recordIds="popUpFormInline.recordIds"
				:style="popUpFormInline.style"
			/>
		</div>
	</div>`,
	props: {
		attributeIdColor: { type: [String, null], required: true },
		attributeIdDate0: { type: String, required: true },
		attributeIdDate1: { type: String, required: true },
		choices: { type: Array, required: false, default: () => [] },
		columns: { type: Array, required: true }, // processed list columns
		collections: { type: Array, required: true },
		collectionIdMapIndexes: { type: Object, required: false, default: () => { return {} } },
		dataOptions: { type: Number, required: false, default: 0 },
		fieldId: { type: String, required: true },
		filters: { type: Array, required: true }, // processed query filters
		formLoading: { type: Boolean, required: true }, // block GET while form is still loading (avoid redundant GET calls)
		hasOpenForm: { type: Boolean, required: true },
		iconId: { type: [String, null], required: true },
		indexColor: { type: [Number, null], required: true }, // index of attribute that provides record color
		indexDate0: { type: Number, required: true }, // index of attribute that provides record date from
		indexDate1: { type: Number, required: true }, // index of attribute that provides record date to
		isHidden: { type: Boolean, required: false, default: false },
		isSingleField: { type: Boolean, required: false, default: false },
		loginOptions: { type: Object, required: true },
		moduleId: { type: String, required: true },
		popUpFormInline: { required: false, default: null },
		query: { type: Object, required: true },
		stepTypeDefault: { type: String, required: true },
		stepTypesShown: { type: [Array, null], required: true },
		usesHotkeys: { type: Boolean, required: true },
		usesPageHistory: { type: Boolean, required: true }
	},
	emits: ['closeInline', 'executeFunction', 'openDoc', 'openForm', 'setArgs', 'setCollectionIndexes', 'setLoginOption'],
	data() {
		return {
			dateStart: null,
			notScrolled: true,
			groups: [],              // gantt groups, by defined column, each with its lines of records
			headerItems: [],
			headerItemsMeta: [],
			groupWidthMin: 80,       // minimum group label width in pixels
			linePixels: 30,          // line height in pixels
			page: 0,                 // which page we are on (0: default, 1: next, -1: prev)
			ready: false,            // component ready to be used
			resizeTimer: null,
			startDate: 0,            // start date (TZ), base for date ranges, set once to keep navigation clear
			stepBase: 8,             // base size of step width in pixels, used to multiply with zoom factor
			stepZoomDefault: 7,      // zoom reset to
			stepZoomMin: 3,
			stepZoomMax: 30,
			steps: 0,                // available steps, calculated based on field size and zoom factor
			unixInput0: null,        // date input, start
			unixInput1: null,        // date input, end
			unixInputActive: false,
			unixTimeRangeStart: null // for time range input
		};
	},
	computed: {
		// unix date range points, 0=gantt start, 1=gantt end
		date0: s => {
			// start 3 steps before page start point
			const d = new Date(s.dateStart.getTime());
			switch (s.stepType) {
				case 'hours': d.setHours(d.getHours() - 3 + (s.page * s.steps)); break;
				case 'days': d.setDate(d.getDate() - 3 + (s.page * s.steps)); break;
				case 'months': d.setMonth(d.getMonth() - 3 + (s.page * s.steps)); break;
				case 'quarters': d.setMonth(d.getMonth() - 9 + (s.page * s.steps * 3)); break;
				case 'half-years': d.setMonth(d.getMonth() - 18 + (s.page * s.steps * 6)); break;
			}
			return d;
		},
		date1: s => {
			const d = new Date(s.date0.getTime());
			switch (s.stepType) {
				case 'hours': d.setHours(d.getHours() + s.steps); break;
				case 'days': d.setDate(d.getDate() + s.steps); break;
				case 'months': d.setMonth(d.getMonth() + s.steps); break;
				case 'quarters': d.setMonth(d.getMonth() + (s.steps * 3)); break;
				case 'half-years': d.setMonth(d.getMonth() + (s.steps * 6)); break;
			}
			return d;
		},

		dateRangeLabel: s => {
			let format = s.settings.dateFormat;
			const d0 = new Date(s.date0.getTime());
			const d1 = new Date(s.date1.getTime());
			switch (s.stepType) {
				case 'hours':
					format = `${s.settings.dateFormat} H:i`;
					if (s.isMobile)
						return s.getDateFormat(d0, format);

					return d0.getDate() === d1.getDate()
						? `${s.getDateFormat(d0, format)}-${s.getDateFormat(d1, 'H:i')}`
						: `${s.getDateFormat(d0, format)} - ${s.getDateFormat(d1, format)}`;
				case 'days':
					d1.setDate(d1.getDate() - 1);
					return s.isMobile
						? s.getDateFormat(d0, format)
						: `${s.getDateFormat(d0, format)} - ${s.getDateFormat(d1, format)}`;
				case 'months':
					format = 'Y-m';
					if (s.isMobile)
						return s.getDateFormat(d0, format);

					d1.setMonth(d1.getMonth() - 1);
					return `${s.getDateFormat(d0, 'Y-m')} - ${s.getDateFormat(d1, 'Y-m')}`;
				case 'quarters':
					{
						const d0Quarter = s.getDateCurrentQuarter(d0);
						if (s.isMobile)
							return `${d0.getFullYear()}-Q${d0Quarter}`;

						d1.setMonth(d1.getMonth() - 3);
						const d1Quarter = s.getDateCurrentQuarter(d1);
						return `${d0.getFullYear()}-Q${d0Quarter} - ${d1.getFullYear()}-Q${d1Quarter}`;
					}
				case 'half-years':
					{
						const d0HalfYear = d0.getMonth() < 6 ? '1' : '2';
						if (s.isMobile)
							return `${d0.getFullYear()}-H${d0HalfYear}`;

						d1.setMonth(d1.getMonth() - 6);
						const d1HalfYear = d1.getMonth() < 6 ? '1' : '2';
						return `${d0.getFullYear()}-H${d0HalfYear} - ${d1.getFullYear()}-H${d1HalfYear}`;
					}
			}
			return '';
		},

		// records in gantt are always grouped (basically 1 calendar line per group)
		//  currently only 1 group level exists (group 0), more could be added to allow nesting
		//  group 0 label expression indexes define, which expression index(es) hold grouping label values
		group0LabelExpressionIndexes: s => {
			const out = [];
			let batchIndexUsed;
			for (let i = 0, j = s.columns.length; i < j; i++) {
				if (i === 0) {
					// get all columns from first used batch index
					batchIndexUsed = s.columns[i].batch;
					out.push(i);

					// if no batch index is used, only use first column
					if (batchIndexUsed === null) break;

				} else if (s.columns[i].batch === batchIndexUsed) {
					out.push(i);
				}
			}
			return out;
		},

		// presentation
		styleLine: s => {
			return [
				`max-width:${s.stepPixels * s.steps}px`,
				`background-size:${s.stepPixels}px ${s.linePixels}px`
			].join(';');
		},

		// simple
		expressions: s => s.getQueryExpressions(s.columns),
		hasChoices: s => s.choices.length > 1,
		hasColor: s => s.attributeIdColor !== null,
		hasCreate: s => s.checkDataOptions(4, s.dataOptions) && s.query.joins.length !== 0 && s.query.joins[0].applyCreate && s.hasOpenForm,
		hasUpdate: s => s.checkDataOptions(2, s.dataOptions) && s.query.joins.length !== 0 && s.query.joins[0].applyUpdate && s.hasOpenForm,
		isEmpty: s => s.groups.length === 0,
		isDateBased: s => s.stepType !== 'hours',
		joins: s => s.fillRelationRecordIds(s.query.joins),
		stepPixels: s => s.stepBase * s.stepZoom,
		styleHeaderItem: s => `width:${s.stepPixels}px;`,
		styleGroupLabel: s => `width:${s.groupWidth > s.groupWidthMin ? s.groupWidth : s.groupWidthMin}px;`,

		// login options
		choiceId: s => s.$root.getOrFallback(s.loginOptions, 'choiceId', s.choices.length === 0 ? null : s.choices[0].id),
		groupWidth: s => s.$root.getOrFallback(s.loginOptions, 'ganttGroupWidth', 180),
		stepType: s => s.$root.getOrFallback(s.loginOptions, 'ganttStepType', s.stepTypeDefault), // gantt step type (hours, days)
		stepZoom: s => s.$root.getOrFallback(s.loginOptions, 'ganttStepZoom', 7),                 // zoom factor for step, 7 is default (7*8=56)
		showGroupLabels: s => s.$root.getOrFallback(s.loginOptions, 'ganttShowGroupLabels', true),

		// stores
		attributeIdMap: s => s.$store.getters['schema/attributeIdMap'],
		iconIdMap: s => s.$store.getters['schema/iconIdMap'],
		appResized: s => s.$store.getters.appResized,
		capApp: s => s.$store.getters.captions.calendar,
		capGen: s => s.$store.getters.captions.generic,
		dateSteps: s => s.$store.getters.constants.ganttSteps,
		isMobile: s => s.$store.getters.isMobile,
		settings: s => s.$store.getters.settings
	},
	beforeCreate() {
		// import at runtime due to circular dependencies
		this.$options.components.MyForm = MyForm;
	},
	mounted() {
		// setup watchers
		this.$watch('appResized', this.resized);
		this.$watch('formLoading', v => { if (!v) this.get(); });
		this.$watch('isHidden', v => { if (!v) this.$nextTick(() => this.setSteps(true)); });
		this.$watch('popUpFormInline', this.resized);
		this.$watch('stepType', () => {
			this.page = 0;
			this.dateStart = this.getDateRounded(new Date());
			this.paramsUpdate(true);
			this.$nextTick(() => this.setSteps(true));
		});
		this.$watch('columns', (valNew, valOld) => {
			if (JSON.stringify(valNew) !== JSON.stringify(valOld)) {
				this.groups = [];
				this.get();
			}
		});
		this.$watch('filters', (valNew, valOld) => {
			if (JSON.stringify(valNew) !== JSON.stringify(valOld))
				this.get();
		});
		this.$watch(() => [this.showGroupLabels, this.stepZoom], () => {
			this.$nextTick(() => this.setSteps(false));
		});
		if (this.usesPageHistory) {
			this.$watch(() => [this.$route.path, this.$route.query], (newVals, oldVals) => {
				if (this.routeChangeFieldReload(newVals, oldVals))
					this.paramsUpdated(true);
			});

			// load initial route parameters
			this.paramsUpdated(false);
		}

		if (this.usesHotkeys)
			window.addEventListener('keydown', this.handleHotkeys);

		if (this.stepTypesShown !== null && this.stepTypesShown.length > 0 && !this.stepTypesShown.includes(this.stepType))
			this.$emit('setLoginOption', 'ganttStepType', this.stepTypesShown[0])

		this.dateStart = this.getDateRounded(new Date());
		this.ready = true;
		this.$nextTick(() => this.setSteps(false));
	},
	unmounted() {
		if (this.usesHotkeys)
			window.removeEventListener('keydown', this.handleHotkeys);
	},
	methods: {
		// external
		checkDataOptions,
		fillRelationRecordIds,
		getCaption,
		getDateAtUtcZero,
		getDateFormat,
		getDateFromUnix,
		getDateShifted,
		getQueryExpressions,
		getQueryExpressionsDateRange,
		getQueryFiltersDateRange,
		getRelationsJoined,
		getUnixFromDate,
		getUnixShifted,
		isAttributeFiles,
		isUnixUtcZero,
		routeChangeFieldReload,
		routeParseParams,
		srcBase64Icon,

		createHeaderItems() {
			this.headerItems = [];
			this.headerItemsMeta = [];

			const addMeta = (steps, value) => {
				this.headerItemsMeta.push({
					steps: steps,
					value: value
				});
			};
			const add = d => {
				let caption = '';
				let showWeekend = false;
				switch (this.stepType) {
					case 'hours': caption = d.getHours(); showWeekend = true; break;
					case 'days': caption = `${d.getDate()}.`; showWeekend = true; break;
					case 'months': caption = `${d.getMonth() + 1}`; break;
					case 'quarters': caption = `Q${parseInt((d.getMonth() + 1) / 3, 10) + 1}`; break;
					case 'half-years': caption = d.getMonth() < 6 ? 'H1' : 'H2'; break;
				}

				this.headerItems.push({
					caption,
					isWeekend: showWeekend && (d.getDay() === 0 || d.getDay() === 6),
					unixTime: this.getUnixFromDate(d)
				});
			};

			// create one header item for each date step
			// create one meta header item for each meta switch (new day/month/quarter/...)
			let stepsTaken = 0;
			const d = new Date(this.date0.getTime());
			while (d < this.date1) {
				stepsTaken++;
				add(d);

				switch (this.stepType) {
					case 'hours':
						d.setHours(d.getHours() + 1);

						// next day meta item
						if (d.getHours() === 0) {
							const dCopy = new Date(d.getTime());
							dCopy.setHours(dCopy.getHours() - 1);

							addMeta(stepsTaken, dCopy.getDate());
							stepsTaken = 0;
						}
						break;
					case 'days':
						d.setDate(d.getDate() + 1);

						// next month meta item
						if (d.getDate() === 1) {
							const dCopy = new Date(d.getTime());
							dCopy.setDate(dCopy.getDate() - 1);

							addMeta(stepsTaken, dCopy.getMonth());
							stepsTaken = 0;
						}
						break;
					case 'months': // fallthrough
					case 'quarters': // fallthrough
					case 'half-years':
						{
							const yearCurr = d.getFullYear();

							switch (this.stepType) {
								case 'months': d.setMonth(d.getMonth() + 1); break;
								case 'quarters': d.setMonth(d.getMonth() + 3); break;
								case 'half-years': d.setMonth(d.getMonth() + 6); break;
							}

							// next year meta item
							if (yearCurr !== d.getFullYear()) {
								addMeta(stepsTaken, yearCurr);
								stepsTaken = 0;
							}
						}
						break;
				}
			}

			// add last meta header item
			if (stepsTaken !== 0) {
				switch (this.stepType) {
					case 'hours': addMeta(stepsTaken, d.getDate()); break;
					case 'days': addMeta(stepsTaken, d.getMonth()); break;
					case 'months': addMeta(stepsTaken, d.getFullYear()); break;
					case 'quarters': addMeta(stepsTaken, d.getFullYear()); break;
					case 'half-years': addMeta(stepsTaken, d.getFullYear()); break;
				}
			}
		},

		// actions
		columnAction(c, row, middleClick) {
			if (c.action === null)
				return;

			if (c.action.openDoc !== null && row.indexRecordIds[c.action.openDoc.relationIndexOpen] !== undefined) {
				this.$emit('openDoc', row.indexRecordIds[c.action.openDoc.relationIndexOpen], c.action.openDoc);
			}
			if (c.action.openForm !== null) {
				this.$emit('openForm', [row], [], middleClick, c.action.openForm);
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
		clickHeaderItem(unix, mousedown) {
			if (!this.hasCreate) return;

			this.unixInputActive = mousedown;
			if (mousedown) {
				this.unixInput0 = unix;
				this.unixInput1 = unix;
				return;
			}

			if (this.unixInput0 !== null && this.unixInput1 !== null) {
				const d0 = new Date(this.unixInput0 * 1000);
				const d1 = new Date(this.unixInput1 * 1000);
				switch (this.stepType) {
					case 'hours': this.unixInput1 += 3600; break; // add 1 hour
					case 'days': break; // dates autom. include the following day, nothing to change
					case 'months': // set to last day of month
						d1.setUTCMonth(d1.getUTCMonth() + 1);
						d1.setUTCDate(0);
						break;
					case 'quarters': // set to last day of last month in quarter
						d1.setUTCMonth(d1.getUTCMonth() + 3);
						d1.setUTCDate(0);
						break;
					case 'half-years': // set to last day of last month in half year
						d1.setUTCMonth(d1.getUTCMonth() + 6);
						d1.setUTCDate(0);
						break;
				}
				if (this.isDateBased) {
					this.unixInput0 = Math.floor(this.getDateAtUtcZero(d0).getTime() / 1000);
					this.unixInput1 = Math.floor(this.getDateAtUtcZero(d1).getTime() / 1000);
				}
				this.$emit('openForm', [], [`attributes=${[
					`${this.attributeIdDate0}_${this.unixInput0}`,
					`${this.attributeIdDate1}_${this.unixInput1}`
				].join(',')}`], false);
			}
			this.unixInput0 = null;
			this.unixInput1 = null;
		},
		handleHotkeys(e) {
			switch (e.key) {
				case 'ArrowLeft': this.pageChange(-1); break;
				case 'ArrowRight': this.pageChange(1); break;
			}
		},
		hoverHeaderItem(unix) {
			if (!this.unixInputActive) return;

			if (unix < this.unixInput0) this.unixInput0 = unix;
			else this.unixInput1 = unix;
		},
		groupWidthSet(add) {
			this.$emit('setLoginOption', 'ganttGroupWidth', add ? this.groupWidth + 20 : this.groupWidth - 20);
			this.resized();
		},
		pageChange(factor) {
			this.page += factor;
			this.paramsUpdate(true);
			this.get();
		},
		resized() {
			clearTimeout(this.resizeTimer);
			this.resizeTimer = setTimeout(() => this.setSteps(false), 150);
		},
		scrollToNow() {
			if (this.page !== 0)
				return this.pageChange(this.page - (this.page * 2));
		},

		// page routing
		paramsUpdate(pushHistory) {
			if (this.usesPageHistory)
				this.$emit('setArgs', this.page !== 0 ? [`page=${this.page}`] : [], pushHistory);
		},
		paramsUpdated(reloadIfChanged) {
			const params = { page: { parse: 'int', value: 0 } };
			this.routeParseParams(params);
			if (this.page !== params.page.value) {
				this.page = params.page.value;

				if (reloadIfChanged)
					this.get();
			}
		},

		// presentation
		displayHeaderMetaItem(value) {
			switch (this.stepType) {
				case 'hours': return `${value}.`; // days shown as: 12., 13., ...
				case 'days': return this.capApp[`month${value}`]; // months shown as: January, ...
				case 'months': // fallthrough
				case 'quarters':
				case 'half-years':
					return value;
			}
			return '';
		},
		setSteps(forceReload) {
			// get count of steps that fit within Gantt content
			const stepsNew = Math.floor(
				this.$refs.content.offsetWidth /
				(this.stepBase * this.stepZoom)
			);

			if (stepsNew === this.steps && !forceReload)
				return;

			this.steps = stepsNew;
			this.get();
		},
		styleLabel(group) {
			return `height:${group.lines.length * this.linePixels}px;`;
		},

		// helpers
		getDateRounded(d) {
			d.setUTCMinutes(0);
			d.setUTCSeconds(0);
			d.setUTCMilliseconds(0);

			if (this.stepType !== 'hours')
				d.setUTCHours(0);

			if (this.stepType !== 'hours' && this.stepType !== 'days')
				d.setUTCDate(1);

			if (this.stepType === 'quarters')
				d.setMonth((this.getDateCurrentQuarter(d) - 1) * 3); // set date to start of current quarter

			if (this.stepType === 'half-years')
				d.setMonth(d.getMonth() < 6 ? 0 : 6); // set date to start of current half-year

			return d;
		},
		getDateCurrentQuarter(d) {
			// returns quarter number, as in 1,2,3,4
			return parseInt(d.getMonth() / 3, 10) + 1;
		},
		getFreeLineIndex(lines, date0, date1) {
			let index;
			for (let i = 0, j = lines.length; i < j; i++) {
				index = i;
				for (const record of lines[i]) {
					// if another record´s date range overlaps, line is not suitable
					if (date0 < record.date1 && record.date0 < date1) {
						index = -1;
						break;
					}
				}
				if (index !== -1)
					return index;
			}
			return index;
		},

		// backend calls
		get() {
			if (this.formLoading || this.isHidden)
				return;

			this.createHeaderItems();
			const d0 = new Date(this.date0.getTime());
			const d1 = new Date(this.date1.getTime());

			// expand range start to include prev. day to include dates that range into today
			if (this.stepType === 'hours')
				d0.setDate(d0.getDate() - 1);

			ws.send('data', 'get', {
				relationId: this.query.relationId,
				joins: this.getRelationsJoined(this.joins),
				expressions: this.getQueryExpressionsDateRange(
					this.attributeIdDate0, this.indexDate0,
					this.attributeIdDate1, this.indexDate1,
					this.attributeIdColor, this.indexColor
				).concat(this.expressions),
				filters: this.filters.concat(this.getQueryFiltersDateRange(
					true, true,
					this.attributeIdDate0, this.indexDate0, this.getUnixFromDate(d0),
					this.attributeIdDate1, this.indexDate1, this.getUnixFromDate(d1)
				)),
				orders: this.query.orders,
				getIds: true
			}, true).then(
				res => {
					// clear existing groups
					this.groups = [];

					// parse result rows to gantt groups
					const groups = [];           // groups
					let groupBy = [];            // group by criteria (can be identical to label)
					let groupColumns = [];       // group column values
					const groupIndexByName = {}; // map of group indexes, key: group name
					let values = [];

					for (const r of res.payload.rows) {
						groupBy = [];
						groupColumns = [];

						// collect special calendar values first
						let date0 = this.getDateFromUnix(r.values[0]);
						let date1 = this.getDateFromUnix(r.values[1]);
						const color = this.hasColor ? r.values[2] : null;
						const isFullDay = this.isUnixUtcZero(r.values[0]) && this.isUnixUtcZero(r.values[1]);

						// parse non-calendar expression values
						values = this.hasColor ? r.values.slice(3) : r.values.slice(2);

						for (let i = 0, j = values.length; i < j; i++) {

							if (!this.group0LabelExpressionIndexes.includes(i))
								continue;

							// add valid attributes as group criteria
							const c = this.columns[i];
							if (c.content === 'attribute' || (c.content === 'query' && c.attributeId !== null)) {
								if (!this.isAttributeFiles(this.attributeIdMap[c.attributeId].content))
									groupBy.push(values[i]);
							} else {
								groupBy.push(values[i]);
							}

							groupColumns.push({
								index: i,
								value: values[i],
								vertical: this.columns[i].flags.vertical
							});
						}
						const name = groupBy.join(' ');

						// add group if not there yet
						if (groupIndexByName[name] === undefined) {
							groupIndexByName[name] = groups.length;
							groups.push({
								lines: [[]], // each line is an array of records
								columns: groupColumns,
								row: r,
								vertical: groupColumns.length === 0 ? false : groupColumns[0].vertical
							});
						}

						if (!isFullDay && this.stepType !== 'hours') {
							// datetime shown in non-hour gantts, shift to UTC time
							date0 = this.getDateShifted(date0, false);
							date1 = this.getDateShifted(date1, false);
						}
						if (isFullDay && this.stepType === 'hours') {
							// dates shown in hour-gantt, shift to local time
							date0 = this.getDateShifted(date0, true);
							date1 = this.getDateShifted(date1, true);
						}
						if (isFullDay) {
							// dates shown, expand date range by one
							date1.setDate(date1.getDate() + 1);
						}

						// check in which line record fits (no overlapping)
						let lineIndex = this.getFreeLineIndex(groups[groupIndexByName[name]].lines, date0, date1);
						if (lineIndex === -1) {
							lineIndex = groups[groupIndexByName[name]].lines.length;
							groups[groupIndexByName[name]].lines.push([]);
						}

						groups[groupIndexByName[name]].lines[lineIndex].push({
							color: color,
							date0: date0,
							date1: date1,
							row: r,
							values: values
						});
					}
					this.groups = groups;

					if (this.notScrolled) {
						this.notScrolled = false;

						if (this.page === 0)
							this.scrollToNow();
					}
				},
				this.$root.genericError
			);
		}
	}
};
