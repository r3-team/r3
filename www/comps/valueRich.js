import { getAttributeFileThumbHref, getAttributeFileVersionHref } from './shared/attribute.js';
import {
	colorAdjustBg, getHtmlStripped, getLinkMeta,
	getNumberFormatted, openDataImageAsNewTag, openLink
} from './shared/generic.js';
import srcBase64Icon from './shared/image.js';
import { getUnixFormat, getUnixShifted, getUtcTimeStringFromUnix } from './shared/time.js';

export default {
	name: 'my-value-rich',
	template: `<div class="value-rich"
		v-if="active"
		@focus="$emit('focus')"
		:class="{ action:isAction, alignEnd, alignMid, bold, color:isColor, files:isFiles, gallery:isGallery, italic, monospace, noShrink, wrap }"
		:style="style"
	>
		<!-- copy to clipboard action -->
		<my-button image="copyClipboard.png"
			v-if="clipboard && !isFiles"
			@trigger="copyToClipboard"
			:blockBubble="true"
			:captionTitle="capGen.button.copyClipboard"
			:naked="true"
		/>

		<!-- link open action -->
		<my-button
			v-if="isLink"
			@trigger="openLink(link.href,link.blank)"
			@trigger-middle="openLink(link.href,link.blank)"
			:blockBubble="true"
			:image="link.image"
			:naked="true"
		/>

		<!-- rating icon -->
		<img class="value-rich-rating-icon"
			v-if="isRating"
			:src="srcBase64Icon(attribute.iconId,'images/star1.png')"
		/>

		<!-- string value -->
		<span v-if="isString" :title="stringValueFull">
			{{ stringValue }}
		</span>

		<!-- action value -->
		<my-button v-if="isAction"
			@trigger="$emit('trigger')"
			@trigger-middle="$emit('triggerMiddle')"
			:blockBubble="true"
			:caption="stringValue"
			:captionTitle="stringValueFull"
			:imageBase64="iconIdAction !== null ? srcBase64Icon(iconIdAction) : 'images/open.png'"
		/>

		<!-- boolean value -->
		<template v-if="isBoolean">
			<img class="boolean" v-if="iconBoolean !== null" :class="boolAtrIcon ? '' : (value ? 'true' : 'false')"
				:src="iconBoolean"
			/>
			<span v-else>{{ value ? capGen.option.yes : capGen.option.no }}</span>
		</template>

		<!-- barcode -->
		<img class="barcode clickable"
			v-if="isBarcode && isGallery"
			@click.left.stop="openDataImageAsNewTag(JSON.parse(value).image)"
			:class="{ previewLarge:previewLarge }"
			:src="JSON.parse(value).image"
		/>

		<!-- drawing -->
		<img class="drawing clickable"
			v-if="isDrawing"
			@click.left.stop="openDataImageAsNewTag(JSON.parse(value).image)"
			:class="{ previewLarge:previewLarge }"
			:src="JSON.parse(value).image"
		/>

		<!-- files -->
		<template v-if="isFiles">
			<a target="_blank"
				v-if="!isGallery"
				v-for="f in files.filter((v,i) => length === 0 || length > i)"
				:href="getAttributeFileVersionHref(attributeId,f.id,f.name,f.version,token)"
				:key="f.id"
			>
				<my-button image="download.png"
					:blockBubble="true"
					:caption="f.name.length < 18 ? f.name : f.name.substr(0,14)+'...'"
					:captionTitle="f.name"
					:naked="true"
				/>
			</a>
			<img class="gallery-item"
				v-if="isGallery"
				v-for="f in files.filter((v,i) => length === 0 || length > i)"
				:class="{ previewLarge:previewLarge }"
				:src="getAttributeFileThumbHref(attributeId,f.id,f.name,f.version,token)"
				:style="styleImage"
			/>

			<!-- to many files counter -->
			<div v-if="length !== 0 && files.length > length" class="files-overflow-counter">
				[+{{ files.length - length }}]
			</div>
		</template>
	</div>`,
	props: {
		alignEnd: { type: Boolean, required: false, default: false },
		alignMid: { type: Boolean, required: false, default: false },
		attributeId: { type: [String, null], required: true },
		basis: { type: Number, required: false, default: 0 },            // size basis (usually column width)
		bold: { type: Boolean, required: false, default: false },
		boolAtrIcon: { type: Boolean, required: false, default: false }, // show attribute icon if boolean is true
		clipboard: { type: Boolean, required: false, default: false },   // copy-to-clipboard action
		display: { type: String, required: false, default: 'default' },  // variant (url, gallery, password, action ...)
		iconIdAction: { type: [String, null], required: false },
		italic: { type: Boolean, required: false, default: false },
		length: { type: Number, required: false, default: 0 },           // max. length if string, max. entries shown if files
		monospace: { type: Boolean, required: false, default: false },
		noShrink: { type: Boolean, required: false, default: false },
		noThousandsSep: { type: Boolean, required: false, default: false },
		previewLarge: { type: Boolean, required: false, default: false },
		value: { required: true },
		valueContent: { type: [null, String], required: false, default: null },
		valueLength: { type: Number, required: false, default: 0 },
		valueLengthFract: { type: Number, required: false, default: 0 },
		wrap: { type: Boolean, required: false, default: false }      // wrap string value
	},
	emits: ['clipboard', 'focus', 'trigger', 'triggerMiddle'],
	watch: {
		value: {
			handler() { this.setValue(); },
			immediate: true
		}
	},
	data() {
		return {
			isAction: false,
			isBarcode: false,
			isBoolean: false,
			isCode: false,
			isColor: false,
			isDrawing: false,
			isFiles: false,
			isGallery: false,
			isLink: false,
			isPassword: false,
			isRating: false,
			isString: false,
			stringValue: '',    // processed value, shown directly
			stringValueFull: '' // processed value, shown as title, no length limit
		};
	},
	computed: {
		active: s => s.value !== null && (!s.boolAtrIcon || s.value !== false),
		attribute: s => s.attributeId !== null ? s.attributeIdMap[s.attributeId] : false,
		files: s => !s.isFiles || s.value === null ? [] : s.value,
		link: s => !s.isLink || s.value === null ? false : s.getLinkMeta(s.display, s.isBarcode ? JSON.parse(s.value).text : s.value),

		// styles
		iconBoolean: s => {
			// if attribute icon is used for bool, it takes precedence, even if nothing is shown
			if (s.boolAtrIcon)
				return s.value && s.attribute.iconId !== null ? s.srcBase64Icon(s.attribute.iconId, '') : null;

			return s.settings.boolAsIcon ? (s.value ? 'images/ok.png' : 'images/cancel.png') : null;
		},
		style: s => {
			const out = [];
			if (s.basis !== 0) out.push(`max-width:${s.basis}px`);
			if (s.isColor) out.push(`background-color:${s.colorAdjustBg(s.value)}`);
			return out.join(';');
		},
		styleImage: s => `max-width:${100 / (s.length === 0 || s.files.length < s.length ? s.files.length : s.length)}%`,

		// store
		attributeIdMap: s => s.$store.getters['schema/attributeIdMap'],
		iconIdMap: s => s.$store.getters['schema/iconIdMap'],
		token: s => s.$store.getters['local/token'],
		capGen: s => s.$store.getters.captions.generic,
		settings: s => s.$store.getters.settings
	},
	methods: {
		// externals
		colorAdjustBg,
		getAttributeFileThumbHref,
		getAttributeFileVersionHref,
		getHtmlStripped,
		getLinkMeta,
		getNumberFormatted,
		getUnixFormat,
		getUnixShifted,
		getUtcTimeStringFromUnix,
		openDataImageAsNewTag,
		openLink,
		srcBase64Icon,

		copyToClipboard() {
			const value = this.isBarcode || this.isCode
				? JSON.parse(this.value).text
				: (!this.isPassword ? this.stringValueFull : this.value);

			navigator.clipboard.writeText(value);
			this.$emit('clipboard');
		},
		setValue() {
			if (this.attribute === false) {
				switch (this.valueContent) {
					case 'integer': this.stringValueFull = this.noThousandsSep ? this.value : this.getNumberFormatted(this.value, 0, 0); break;
					case 'numeric': this.stringValueFull = this.getNumberFormatted(this.value, this.valueLength, this.valueLengthFract); break;
					default: this.stringValueFull = this.value !== null ? this.value : ''; break;
				}
			}
			else {
				// some attribute content/content use combinations show something other than a regular string
				switch (this.attribute.content) {
					case 'boolean':
						this.isBoolean = true;
						return;
					case 'files':
						this.isGallery = this.display === 'gallery';
						this.isFiles = true;
						return;

					// text
					case 'text': // fallthrough
					case 'varchar':
						// handle different uses and display options
						switch (this.attribute.contentUse) {
							case 'color': this.isColor = true; return;
							case 'drawing': this.isDrawing = true; return;

							case 'barcode': // fallthrough
							case 'barcode_codabar': // fallthrough
							case 'barcode_code39': // fallthrough
							case 'barcode_code128': // fallthrough
							case 'barcode_ean8': // fallthrough
							case 'barcode_ean13': // fallthrough
							case 'barcode_itf': // fallthrough
							case 'barcode_qrcode': // fallthrough
							case 'barcode_upc_a': // fallthrough
							case 'barcode_upc_e':
								this.isBarcode = true;
								this.stringValueFull = JSON.parse(this.value).text;
								break;
							case 'code':
								this.isCode = true;
								this.stringValueFull = JSON.parse(this.value).text;
								break;
							case 'richtext':
								this.stringValueFull = this.getHtmlStripped(this.value);
								break;
							default:
								this.stringValueFull = this.value;
								break;
						}
						break;

					// integers
					case 'integer': // fallthrough
					case 'bigint':
						switch (this.attribute.contentUse) {
							case 'date': // shift to local offset to show correct date
								this.stringValueFull = this.getUnixFormat(this.getUnixShifted(this.value, true), this.settings.dateFormat);
								break;
							case 'datetime': this.stringValueFull = this.getUnixFormat(this.value, `${this.settings.dateFormat} H:i`); break;
							case 'time': this.stringValueFull = this.getUtcTimeStringFromUnix(this.value); break;
							default:
								this.stringValueFull = this.noThousandsSep ? this.value : this.getNumberFormatted(this.value, 0, 0);
								break;
						}
						break;

					// decimals
					case 'numeric': // fallthrough
					case 'double precision':
					case 'real':
						this.stringValueFull = this.getNumberFormatted(this.value, this.attribute.length, this.attribute.lengthFract);
						break;

					// others (UUID)
					default: this.stringValueFull = this.value; break;
				}
			}

			// display options
			switch (this.display) {
				case 'action':
					// action value uses string value for button caption
					this.isAction = true;
					this.setStringValue();
					return;
				case 'gallery':
					// gallery option is available for barcode attributes, does not show string
					this.isGallery = true;
					return;
				case 'password':
					this.isPassword = true;
					this.stringValueFull = '**********';
					break;
				case 'email': // fallthrough
				case 'phone': // fallthrough
				case 'url': this.isLink = true; break;
				case 'rating': this.isRating = true; break;
			}

			// only string values left
			this.isString = true;
			this.setStringValue();
		},
		setStringValue() {
			this.stringValue = this.length !== 0 && this.stringValueFull.length > this.length
				? `${this.stringValueFull.substring(0, this.length - 3)}...`
				: this.stringValueFull;
		}
	}
};
