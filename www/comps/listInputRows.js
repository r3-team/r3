export default {
	name: 'my-list-input-rows',
	template: `<div class="list-input-rows-wrap">
		<table class="list-input-rows" :class="{ clickable:!readonly, 'multi-line':showAllValues }">
			<tbody>
				<tr v-for="(r,i) in rows" @click.stop="clickRow(r)">

					<!-- icons -->
					<td class="minimum">
						<div class="list-input-row-items nowrap">

							<!-- either field/attribute icon or gallery file from first column -->
							<slot name="input-icon"
								v-if="!hasGalleryIcon || r.values[0] === null"
							/>
							<my-value-rich class="context-list-input"
								v-else
								@focus="$emit('focus')"
								:alignEnd="columns[0].flags.alignEnd"
								:alignMid="columns[0].flags.alignMid"
								:attributeId="columns[0].attributeId"
								:class="{ clickable:showAllValues && !readonly }"
								:basis="columns[0].basis"
								:bold="columns[0].bold"
								:boolAtrIcon="columns[0].boolAtrIcon"
								:display="columns[0].display"
								:length="columns[0].length"
								:monospace="columns[0].flags.monospace"
								:noShrink="columns[0].flags.noShrink"
								:noThousandsSep="columns[0].flags.noThousandsSep"
								:value="r.values[0]"
								:valueContent="columns[0].value.content"
								:valueLength="columns[0].value.length"
								:valueLengthFract="columns[0].value.lengthFract"
								:wrap="columns[0].flags.wrap"
							/>
						</div>
					</td>

					<!-- category input check box -->
					<td class="minimum" v-if="showAllValues">
						<div class="list-input-row-checkbox">
							<my-label :disabled="readonly" :image="getCheckIcon(recordIdsSelected.includes(r.indexRecordIds['0']))" />
						</div>
					</td>

					<!-- values -->
					<td v-for="(b,bi) in columnBatches" :style="b.style">
						<div class="list-input-row-items">
							<template v-for="(ci,cii) in b.columnIndexes">
								<my-value-rich class="context-list-input"
									v-if="r.values[ci] !== null && !columns[ci].flags.relHide && (!hasGalleryIcon || bi !== 0 || cii !== 0)"
									@focus="$emit('focus')"
									@trigger="$emit('clickedColumnAction',columns[ci],r,false)"
									@triggerMiddle="$emit('clickedColumnAction',columns[ci],r,true)"
									:alignEnd="columns[ci].flags.alignEnd"
									:alignMid="columns[ci].flags.alignMid"
									:attributeId="columns[ci].attributeId"
									:basis="columns[ci].basis"
									:bold="columns[ci].flags.bold"
									:boolAtrIcon="columns[ci].flags.boolAtrIcon"
									:clipboard="columns[ci].flags.clipboard"
									:display="columns[ci].display"
									:iconIdAction="columns[ci].iconIdAction"
									:italic="columns[ci].flags.italic"
									:key="ci"
									:length="columns[ci].length"
									:monospace="columns[ci].flags.monospace"
									:noShrink="columns[ci].flags.noShrink"
									:noThousandsSep="columns[ci].flags.noThousandsSep"
									:value="r.values[ci]"
									:valueContent="columns[ci].value.content"
									:valueLength="columns[ci].value.length"
									:valueLengthFract="columns[ci].value.lengthFract"
									:wrap="columns[ci].flags.wrap"
								/>
							</template>
						</div>
					</td>

					<!-- actions -->
					<td class="minimum">
						<div class="list-input-row-items nowrap justifyEnd">
							<my-button image="question.png"
								v-if="isWithHelp"
								@trigger="$emit('showHelp')"
								:blockBubble="true"
								:captionTitle="capGen.contextHelp"
								:naked="true"
							/>
							<my-button image="open.png"
								v-if="showOpen"
								@trigger="$emit('clickedOpen',r)"
								@trigger-middle="$emit('clickedOpenMiddle',r)"
								:blockBubble="true"
								:captionTitle="capGen.recordOpen"
								:naked="true"
							/>
							<my-button image="cancel.png"
								v-if="!showAllValues"
								@trigger="$emit('clickedRowRemove',i)"
								:active="!readonly"
								:blockBubble="true"
								:captionTitle="capGen.recordRemove"
								:naked="true"
							/>
						</div>
					</td>
				</tr>
			</tbody>
		</table>
	</div>`,
	props: {
		columns: { type: Array, required: true },
		columnBatches: { type: Array, required: true },
		hasGalleryIcon: { type: Boolean, required: true },
		isWithHelp: { type: Boolean, required: false, default: false },
		multiInput: { type: Boolean, required: true }, // more than 1 row can be selected at the same time
		readonly: { type: Boolean, required: true },
		recordIdsSelected: { type: Array, required: true },
		rows: { type: Array, required: true },
		showAllValues: { type: Boolean, required: true }, // for category display option
		showOpen: { type: Boolean, required: true }
	},
	emits: ['clickedColumnAction', 'clickedOpen', 'clickedOpenMiddle', 'clickedRow', 'clickedRowRemove', 'focus', 'showHelp'],
	computed: {
		capGen: s => s.$store.getters.captions.generic
	},
	methods: {
		// presentation
		getCheckIcon(s) {
			return this.multiInput
				? (s ? 'checkbox1.png' : 'checkbox0.png')
				: (s ? 'radio1.png' : 'radio0.png');
		},

		// actions
		clickRow(r) {
			if (!this.readonly)
				this.$emit('clickedRow', r);
		}
	}
};
