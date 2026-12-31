import MyForm from './form.js';
import MyMapLayer from './mapLayer.js';
import MyMapOptions from './mapOptions.js';
import {
	getAttributeFileThumbHref,
	isAttributeGeometryAll, isAttributeGeometryLineString,
	isAttributeGeometryPoint, isAttributeGeometryPolygon
} from './shared/attribute.js';
import { getUuidV4 } from './shared/crypto.js';
import { colorApplyAlpha, colorDarken, openLinkAsDownload } from './shared/generic.js';
import { jsLibrariesLoadNoCache } from './shared/jsLibrary.js';
import { getFiltersEncapsulated } from './shared/query.js';
import {
	getTemplateGeoLayerBaseOption,
	getTemplateGeoLayerDataOption
} from './shared/templates.js';

export default Vue.defineAsyncComponent(async () => {
	await jsLibrariesLoadNoCache(["externals/openlayers/ol.js", "externals/proj4.js"]);

	return {
		name: "my-map",
		components: { MyMapLayer, MyMapOptions },
		template: `<div class="my-map" :class="{ clickable:isUsable, isSingleField }">

			<!-- hover menus -->
			<div class="app-sub-window"
				v-if="isShowHover"
				@click.self.stop="showOptions = false; showDeleteWarning = false"
				:class="{'under-header':!isMobile}"
			>
				<!-- delete warning -->
				<div class="contentBox float my-map-delete-warning" v-if="showDeleteWarning">
					<div class="top lower">
						<div class="area">
							<my-label image="warning.png" :caption="capGen.warning" />
						</div>
					</div>
					<div class="content grow column gap">
						<p v-html="capApp.message.deleteWarning.join('<br /><br />')"></p>
						<my-button-check v-model="skipDeleteWarning" :caption="capGen.skipWarningNextTime" />
						<div class="row centered space-between">
							<my-button image="shred.png"
								@trigger="delAskCont"
								:blockBubble="true"
								:cancel="true"
								:caption="capGen.button.delete"
							/>
							<my-button image="cancel.png"
								@trigger="showDeleteWarning = false"
								:blockBubble="true"
								:caption="capGen.button.cancel"
							/>
						</div>
					</div>
				</div>

				<!-- map options -->
				<div class="contentBox float scroll my-map-options" v-if="showOptions">
					<div class="top lower">
						<div class="area">
							<img class="icon" src="images/mapCog.png" />
							<div class="caption">{{ capGen.options }}</div>
						</div>
						<my-button image="cancel.png"
							@trigger="showOptions = false"
							:blockBubble="true"
							:cancel="true"
						/>
					</div>
					<div class="content grow default-inputs no-padding">
						<my-map-options
							@update:layerBaseIdsOrdered="layerChangeOrder($event,false)"
							@update:layerBaseLoginOption="layerBaseChangeLoginOption"
							@update:layerDataIdsOrdered="layerChangeOrder($event,true)"
							@update:layerDataLoginOption="layerDataChangeLoginOption"
							:layerBaseIdMap
							:layerBaseIdMapOptions
							:layerBaseIdsOrdered
							:layerDataIdMap
							:layerDataIdMapOptions
							:layerDataIdsOrdered
							:moduleId
							:zoomLabel
							:zoomMax
							:zoomMin
						/>
					</div>
				</div>
			</div>

			<my-label v-if="!isGeoEnabled" image="warning.png"
				:caption="capApp.message.geoFeaturesDisabled"
				:large="true"
				:wrap="true"
			/>
			<my-label v-if="isGeoEnabled && !isWithLayersBase" image="warning.png"
				:caption="capApp.message.layersBaseUndefined"
				:large="true"
				:wrap="true"
			/>

			<div class="my-map-content" v-show="isUsable" ref="map" />
			<div class="my-map-hover-label" v-show="labelHover !== null" v-html="labelHover" :style="labelHoverStyle" />
			<div class="my-map-toolbox" v-if="isUsable && isWithLayersData">

				<my-label image="drawing.png" :captionTitle="capApp.drawTools" />
				<div class="my-map-action-set vertical">
					<div class="my-map-tool"
						v-for="t in toolsDraw"
						@click.left.exact="toolChange(t)"
						@click.right.exact.prevent="toolChange(null)"
						:class="{ clickable:toolUseable[t], active:toolActive === t }"
						:title="toolMeta[t].hint"
					>
						<img :src="'images/'+toolMeta[t].image" />
					</div>
					<my-button image="undo.png"
						@trigger="historyUndoExec"
						:active="isWithHistoryUndo"
						:captionTitle="capGen.button.undo"
						:naked="true"
					/>
				</div>

				<div class="my-map-action-set vertical">
					<div class="my-map-tool"
						@click.left.exact="toolChange(null)"
						:class="{ clickable:toolUseable.select, active:toolActive === null }"
						:title="capGen.recordOpen"
					>
						<img src="images/open.png" />
					</div>
					<div class="my-map-tool"
						@click.left.exact="toolChange('delete')"
						@click.right.exact.prevent="toolChange(null)"
						:class="{ clickable:toolUseable.delete, active:toolActive === 'delete' }"
						:title="capGen.recordRemove"
					>
						<img src="images/delete.png" />
					</div>
				</div>
				<div class="my-map-action-set vertical">
					<my-button image="refresh.png"
						@trigger="reloadDataLayers"
						:captionTitle="capGen.button.refresh"
						:naked="true"
					/>
					<div class="my-map-tool clickable" @click.left.exact="downloadMap" :title="capGen.button.download">
						<img src="images/download.png" />
					</div>
					<div class="my-map-tool clickable" @click.left.exact="showOptions = true" :title="capGen.options">
						<img src="images/mapCog.png" />
					</div>
				</div>
			</div>

			<div class="my-map-layers" v-if="isUsable">
				<!-- zoom level -->
				<my-label image="search.png" :captionTitle="capGen.zoom" />
				<div class="my-map-action-set">
					<my-button image="add2.png"
						@trigger="mapZoomChange(true,false)"
						@trigger-shift="mapZoomChange(true,true)"
						:naked="true"
					/>
					<span class="my-map-zoom-label clickable" @click="mapZoomReset">{{ zoomLabel }}</span>
					<my-button image="dash2.png"
						@trigger="mapZoomChange(false,false)"
						@trigger-shift="mapZoomChange(false,true)"
						:naked="true"
					/>
				</div>

				<!-- data layer selection -->
				<template v-if="isWithLayersData">
					<my-label image="database.png" :captionTitle="capGen.layersData" />
					<my-map-layer
						v-for="(id,i) in layerDataIdsOrdered"
						@layerChangeEdit="layerChangeEdit(id)"
						@layerChangeHidden="layerDataChangeLoginOption(id,'hidden',$event)"
						:isHiddenByOption="layerDataIdsHidden.includes(id)"
						:isHiddenByZoom="layerDataIdsHiddenByZoom.includes(id)"
						:isSelected="layerDataIdEdit === id"
						:layer="layerDataIdMap[id]"
						:layerIndex="i"
						:layerOptions="layerDataIdMapOptions[id]"
						:moduleId
					/>
				</template>

				<!-- base layer selection -->
				<my-label image="map.png" :captionTitle="capGen.layersBase"  />
				<div class="my-map-action-set" v-for="id in layerBaseIdsOrdered">
					<span>{{ layerBaseIdMap[id].name }}</span>
					<my-button
						@trigger="layerBaseChangeLoginOption(id,'hidden',!layerBaseIdsHidden.includes(id))"
						:captionTitle="capApp.layerToggle"
						:image="layerBaseIdsHidden.includes(id) ? 'visible0.png' : 'visible1.png'"
						:naked="true"
					/>
				</div>
			</div>

			<!-- inline form -->
			<div class="my-map-inline-form" v-if="popUpFormInline !== null">
				<my-form class="inline"
					@close="$emit('closeInline')"
					@record-deleted="reloadDataLayers"
					@record-updated="reloadDataLayers"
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
			coords: { type: [Array, null], required: true }, // coordinates to move map to, applied on change
			fieldId: { type: String, required: true },
			formLoading: { type: Boolean, required: true },
			isHidden: { type: Boolean, required: false, default: false },
			isSingleField: { type: Boolean, required: true },
			layerDataDefinitions: { type: Array, required: true },
			layerIdMapFilters: { type: Object, required: true }, // processed filters for each layer
			loginOptions: { type: Object, required: true },
			moduleId: { type: String, required: true },
			popUpFormInline: { type: [Object, null], required: false, default: null },
			readonly: { type: Boolean, required: true },
		},
		emits: ['closeInline', 'openForm', 'setLoginOption'],
		data() {
			return {
				coordinatesStart: [0, 0],
				deleteWaitFeature: null,
				deleteWaitLayerId: null,
				historyFeaturesModifyBegin: [],
				historyUndo: [],
				interaction: {}, // current interactions (draw, modify, ...)
				interactionHover: null, // hover interaction, always active
				labelHover: null, // label text to show on hover over a feature
				labelHoverPosX: 0,
				labelHoverPosY: 0,
				layerBaseIdsOrderedDefault: [], // IDs of base layers used for this map
				layerDataIdEdit: null, // ID of data layer active for editing
				layerDataIdFormOpened: null, // ID of data layer, for which form was opened last (null if empty)
				layerBaseIdMapOptionsInstance: {}, // map base layer options, defined in instance (assigned to map field)
				layerDataIdMapOptionsInstance: {}, // map data layer options, defined in instance (assigned to map field)
				layersData: [],
				geoJsonFormatter: null,
				map: null,
				showDeleteWarning: false,
				showOptions: false,
				skipDeleteWarning: false,
				sridsDefault: [3857, 4326], // supported by openlayers by default
				toolActive: null,
				toolsDraw: ['point', 'line', 'polygon', 'circle', 'modify', 'measure'],
				viewSrid: 3857, // view projection and CRS vectors are stored in
				zoom: 0,
				zoomDefault: 2,
				zoomMax: 20,
				zoomMin: 0,
			};
		},
		computed: {
			// base layers (readonly, WMF, tile map data, etc.) with meta data (id, name, ...)
			layersBase: s => {
				const out = [];
				for (const id of s.layerBaseIdsOrderedDefault) {
					const l = s.layerBaseIdMapInstance[id];
					if (l === undefined)
						continue;

					const params = {};
					for (const k in l.parameters) {
						params[k.toUpperCase()] = l.parameters[k];
					}
					const source = new ol.source.TileWMS({ crossOrigin: 'anonymous', url: l.url, params, projection: `EPSG:${l.srid}` });
					out.push({ id, name: l.name, layer: new ol.layer.Tile({ source }) });
				}
				return out;
			},
			layerBaseIdMap: s => {
				const out = {};
				s.layersBase.forEach(v => { out[v.id] = v });
				return out;
			},
			layerBaseIdsHidden: s => {
				const out = [];
				s.layersBase.forEach(l => { if (s.layerBaseIdMapOptions[l.id]?.hidden ?? false) out.push(l.id) });
				return out;
			},
			layerBaseIdsOrdered: s => {
				const idsOrdered = JSON.parse(JSON.stringify(s.layerBaseIdsOrderedDefault));
				const idsOrderedCustom = s.$root.getOrFallback(s.loginOptions, 'layerBaseIdsOrdered', idsOrdered);
				return idsOrdered.sort((a, b) => idsOrderedCustom.indexOf(a) - idsOrderedCustom.indexOf(b));
			},
			layerDataIdMap: s => {
				const out = {};
				s.layersData.forEach(l => { out[l.id] = l });
				return out;
			},
			layerDataIdsHidden: s => {
				const out = [];
				s.layersData.forEach(l => { if (s.layerDataIdMapOptions[l.id]?.hidden ?? false) out.push(l.id) });
				return out;
			},
			layerDataIdsHiddenByZoom: s => {
				const out = [];
				s.layersData.forEach(l => {
					const opt = s.layerDataIdMapOptions[l.id];
					if (opt !== undefined && (opt.zoomMax < s.zoom || opt.zoomMin > s.zoom))
						out.push(l.id);
				});
				return out;
			},
			layerDataIdsOrderedDefault: s => {
				const out = [];
				s.layersData.forEach(l => { out.push(l.id) });
				return out;
			},
			toolMeta: s => {
				return {
					circle: { hint: `${s.capGen.draw}: ${s.capGen.circle}`, image: 'all.png' },
					line: { hint: `${s.capGen.draw}: ${s.capGen.line}`, image: 'dotLine.png' },
					measure: { hint: s.capApp.measureDistance, image: 'ruler.png' },
					modify: { hint: s.capGen.button.edit, image: 'edit.png' },
					point: { hint: `${s.capGen.draw}: ${s.capGen.point}`, image: 'dot.png' },
					polygon: { hint: `${s.capGen.draw}: ${s.capGen.polygon}`, image: 'dotPolygon.png' },
				};
			},
			toolUseable: s => {
				return {
					circle: s.layerDataEditActive !== false && s.layerDataEditActive.action.create && s.layerDataEditActive.content.polygon,
					delete: s.layerDataEditActive !== false && s.layerDataEditActive.action.delete,
					line: s.layerDataEditActive !== false && s.layerDataEditActive.action.create && s.layerDataEditActive.content.lineString,
					measure: true,
					modify: s.layerDataEditActive !== false && s.layerDataEditActive.action.update,
					point: s.layerDataEditActive !== false && s.layerDataEditActive.action.create && s.layerDataEditActive.content.point,
					polygon: s.layerDataEditActive !== false && s.layerDataEditActive.action.create && s.layerDataEditActive.content.polygon,
					select: s.layerDataEditActive !== false && s.layerDataEditActive.action.update,
				};
			},

			// simple
			isGeoEnabled: s => s.$store.getters.isGeoEnabled,
			isMobile: s => s.$store.getters.isMobile,
			isShowHover: s => s.showOptions || s.showDeleteWarning,
			isUsable: s => s.isGeoEnabled && s.isWithLayersBase,
			isWithLayersBase: s => s.layersBase.length !== 0,
			isWithLayersData: s => s.layersData.length !== 0,
			isWithHistoryUndo: s => s.historyUndo.length !== 0,
			labelHoverStyle: s => `left:${s.labelHoverPosX}px;top:${s.labelHoverPosY}px`,
			layerDataEditActive: s => s.layerDataIdEdit !== null && !s.layerDataIdsHidden.includes(s.layerDataIdEdit) && !s.layerDataIdsHiddenByZoom.includes(s.layerDataIdEdit) ? s.layerDataIdMap[s.layerDataIdEdit] : false,
			layerBaseIdMapOptions: s => { return { ...s.layerBaseIdMapOptionsInstance, ...s.layerBaseIdMapOptionsLogin }; },
			layerBaseIdMapOptionsLogin: s => s.$root.getOrFallback(s.loginOptions, 'layerBaseIdMapOptions', {}),
			layerDataIdMapOptions: s => { return { ...s.layerDataIdMapOptionsInstance, ...s.layerDataIdMapOptionsLogin }; },
			layerDataIdMapOptionsLogin: s => s.$root.getOrFallback(s.loginOptions, 'layerDataIdMapOptions', {}),
			layerDataIdsOrdered: s => s.$root.getOrFallback(s.loginOptions, 'layerDataIdsOrdered', s.layerDataIdsOrderedDefault).filter(id => s.layerDataIdMap[id] !== undefined),
			toolHoverEnabled: s => s.layerDataEditActive !== false && (s.toolActive === null || s.toolActive === 'delete'),
			zoomLabel: s => (Math.ceil(s.zoom * 10) / 10).toFixed(1), // 15.00003 is larger than 15, math ceil to 15.1 to make layer visibility clear

			// stores
			attributeIdMap: s => s.$store.getters['schema/attributeIdMap'],
			capApp: s => s.$store.getters.captions.map,
			capGen: s => s.$store.getters.captions.generic,
			layerBaseIdMapInstance: s => s.$store.getters.geoLayerBaseIdMap,
			token: s => s.$store.getters['local/token'],
		},
		beforeCreate() {
			// import at runtime due to circular dependencies
			this.$options.components.MyForm = MyForm;
		},
		mounted() {
			this.geoJsonFormatter = new ol.format.GeoJSON();

			this.$watch('coords', v => {
				if (v !== null && v.length === 3 && this.map !== null)
					this.map.getView().setCenter(ol.proj.fromLonLat([v[0], v[1]], `EPSG:${v[2]}`));
			});
			this.$watch('formLoading', v => {
				if (!v) this.reloadDataLayers();
			});
			this.$watch('isHidden', v => {
				if (!v) this.$nextTick(() => this.reset());
			});
			this.$watch('layerIdMapFilters', (v, o) => {
				if (JSON.stringify(v) !== JSON.stringify(o))
					this.reloadDataLayers();
			});

			// fetch options assigned to map field
			ws.send('geoFieldAssign', 'get', this.fieldId, true).then(
				res => {
					// general options
					this.coordinatesStart = [res.payload.coordLon, res.payload.coordLat];
					this.layerBaseIdsOrderedDefault = res.payload.layerBaseIdsOrdered;
					this.layerBaseIdMapOptionsInstance = res.payload.layerBaseIdMapOption;
					this.layerDataIdMapOptionsInstance = res.payload.layerDataIdMapOption;
					this.viewSrid = res.payload.srid;
					this.zoom = res.payload.zoom;
					this.zoomDefault = res.payload.zoom;
					this.zoomMax = res.payload.zoomMax;
					this.zoomMin = res.payload.zoomMin;

					// finish up, if requested base layers are known
					if (!this.layerBaseIdsOrderedDefault.some(id => this.layerBaseIdMapInstance[id] === undefined))
						return this.reset();

					// refresh base layers
					const customSrids = [];
					ws.send('geoLayerBase', 'get', null, true).then(
						res => {
							this.$store.commit('geoLayerBaseIdMap', res.payload);

							// check for non-default CRS
							if (!this.sridsDefault.includes(this.viewSrid))
								customSrids.push(this.viewSrid);

							for (const id of this.layerBaseIdsOrderedDefault) {
								const l = this.layerBaseIdMapInstance[id];
								if (!this.sridsDefault.includes(l.srid))
									customSrids.push(l.srid);
							}

							if (customSrids.length === 0)
								return this.reset();

							// register custom CRS definitions if needed
							import('../externals/proj4-list.js').then(module => {
								const list = module.default;

								const epsgDefs = [];
								for (const srid of customSrids) {
									const epsg = `EPSG:${srid}`;
									if (list[epsg] === undefined) {
										console.warn(`cannot find definition for ${epsg}, layer will not work correctly`,);
										continue;
									}
									epsgDefs.push(list[epsg]);
								}
								proj4.defs(epsgDefs);
								ol.proj.proj4.register(proj4);
								this.reset();
							}, this.$root.genericError);
						},
						this.$root.genericError
					);
				},
				this.$root.genericError
			);
		},
		unmounted() { },
		methods: {
			// externals
			colorApplyAlpha,
			colorDarken,
			getAttributeFileThumbHref,
			getFiltersEncapsulated,
			getTemplateGeoLayerBaseOption,
			getTemplateGeoLayerDataOption,
			getUuidV4,
			isAttributeGeometryAll,
			isAttributeGeometryLineString,
			isAttributeGeometryPoint,
			isAttributeGeometryPolygon,
			openLinkAsDownload,

			// presentation
			getMetersReadable(v) {
				return v < 1000 ? `${v.toFixed(2)}m` : `${(v / 1000).toFixed(2)}km`;
			},

			// actions
			downloadMap() {
				const canvas = document.createElement('canvas');
				const size = this.map.getSize();
				canvas.width = size[0];
				canvas.height = size[1];

				this.map.setTarget(canvas);
				this.map.once('rendercomplete', () => {
					this.openLinkAsDownload(canvas.toDataURL('image/png'), 'map-export.png');
					this.map.setTarget(this.$refs.map); // reset map target
				});
			},
			getFeatureStyle(layerId, feature, isHover) {
				const isOpenFormInline = this.popUpFormInline !== null && this.popUpFormInline.recordIds.length === 1;
				const isOpenRecord = this.layerDataIdFormOpened === layerId && isOpenFormInline && feature.getId() === this.popUpFormInline.recordIds[0];

				const layer = this.layerDataIdMap[layerId];
				const alpha = isHover || isOpenRecord ? 0.8 : 0.6;
				const borderWidth = isHover || isOpenRecord ? 3.5 : 2.5;
				const colorFill = this.colorApplyAlpha(`#${feature.get('colorFill') ?? layer.colorFill}`, alpha);
				const colorStroke = this.colorDarken(colorFill, alpha * 100);
				const filesImageAtr = feature.get('image') ?? null;
				const fileIcon = filesImageAtr === null || filesImageAtr.length < 1 ? null : filesImageAtr[0];
				const iconHeight = isHover || isOpenRecord ? 36 : 32;
				const iconSrc = fileIcon === null ? null
					: this.getAttributeFileThumbHref(layer.attributeIdDataImage, fileIcon.id, fileIcon.name, fileIcon.version, this.token);
				const lineWidth = isHover || isOpenRecord ? 9 : 8;
				const label = feature.get('label') ?? null;

				const getStyleIconAbove = src => new ol.style.Style({
					image: new ol.style.Icon({ anchor: [0.5, 1.1], crossOrigin: 'anonymous', height: iconHeight, src })
				});
				const getStyleIconCenterLine = () => new ol.style.Style({
					geometry: f => {
						const line = f.getGeometry();
						return new ol.geom.Point(line.getCoordinateAt(0.5));
					},
					image: new ol.style.Icon({ crossOrigin: 'anonymous', height: iconHeight, src: iconSrc })
				});
				const getStyleIconCenterShape = () => new ol.style.Style({
					geometry: f => f.getGeometry().getInteriorPoint(),
					image: new ol.style.Icon({ crossOrigin: 'anonymous', height: iconHeight, src: iconSrc })
				});
				const getStyleLine = () => new ol.style.Style({
					stroke: new ol.style.Stroke({ color: colorFill, width: lineWidth })
				});
				const getStylePoint = () => new ol.style.Style({
					image: new ol.style.Circle({
						radius: 8, fill: new ol.style.Fill({ color: colorFill }),
						stroke: new ol.style.Stroke({ color: colorStroke, width: borderWidth }),
					})
				});
				const getStylePolygon = () => new ol.style.Style({
					fill: new ol.style.Fill({ color: colorFill }),
					stroke: new ol.style.Stroke({ color: colorStroke, width: borderWidth }),
				});
				const getStyleText = isLine => new ol.style.Style({
					text: new ol.style.Text({
						declutterMode: 'declutter',
						text: label,
						font: 'bold 16px Calibri,sans-serif',
						fill: new ol.style.Fill({ color: '#000' }),
						placement: isLine ? 'line' : 'point',
						stroke: new ol.style.Stroke({ color: '#fff', width: 2 }),
						offsetY: isLine ? 0 : 10
					})
				});

				switch (feature.getGeometry().getType()) {
					case 'LineString': return [
						getStyleLine(),
						...(iconSrc !== null ? [getStyleIconCenterLine()] : []),
						...(label !== null ? [getStyleText(true)] : [])
					];
					case 'Point': return [
						getStylePoint(),
						...(iconSrc !== null ? [getStyleIconAbove(iconSrc)] : []),
						...(label !== null ? [getStyleText(false)] : [])
					];
					case 'Polygon': return [
						getStylePolygon(),
						...(iconSrc !== null ? [getStyleIconCenterShape()] : []),
						...(label !== null ? [getStyleText(false)] : [])
					];
				}
				return null;
			},
			layersApplyHidden() {
				const run = (layers, layerIdsHidden, isData) => {
					layers.forEach(l => {
						const isVisibleOld = l.layer.getVisible();
						const isVisibleNew = !layerIdsHidden.includes(l.id);

						if (isVisibleOld !== isVisibleNew)
							l.layer.setVisible(isVisibleNew);

						if (isVisibleOld !== isVisibleNew && isData) {
							const layerDataIdsHidden = this.layerDataIdsHidden.concat(this.layerDataIdsHiddenByZoom);
							if (isVisibleNew && (this.layerDataIdEdit === null || layerDataIdsHidden.includes(this.layerDataIdEdit))) {
								// layer is set to be visible, switch to this data layer, if current edit data layer is hidden
								this.layerChangeEdit(l.id);
							}
							if (!isVisibleNew && this.layerDataIdEdit === l.id) {
								// layer is set to be hidden, switch to other data layer for edit (if available)
								this.layersData.forEach(v => {
									if (v.id !== l.id && !layerDataIdsHidden.includes(v.id))
										this.layerChangeEdit(v.id);
								});

								// if no other layer could be switched to, disable edit data layer
								if (this.layerDataIdEdit === l.id)
									this.layerChangeEdit(null);
							}
						}
					});
				};
				run(this.layersBase, this.layerBaseIdsHidden, false);
				run(this.layersData, this.layerDataIdsHidden, true);
			},
			layersApplyOrder() {
				// update z-index based on new order (add 1000 data layers to keep them above base layers)
				this.layersBase.forEach(l => { l.layer.setZIndex((this.layerBaseIdsOrdered.indexOf(l.id) * -1)); });
				this.layersData.forEach(l => { l.layer.setZIndex((this.layerDataIdsOrdered.indexOf(l.id) * -1) + 1000); });
			},
			layersApplyZoomMinMax() {
				this.layersData.forEach(l => {
					l.layer.setMaxZoom(this.layerDataIdMapOptions[l.id]?.zoomMax ?? this.zoomMax);
					l.layer.setMinZoom(this.layerDataIdMapOptions[l.id]?.zoomMin ?? this.zoomMin);
				});
			},
			layerChangeEdit(id) {
				this.layerDataIdEdit = id;
				this.toolChange(null);
			},
			layerChangeOrder(ids, isData) {
				this.$emit('setLoginOption', isData ? 'layerDataIdsOrdered' : 'layerBaseIdsOrdered', ids);
				this.$nextTick(this.layersApplyOrder);
			},
			layerBaseChangeLoginOption(id, key, value) {
				const opts = JSON.parse(JSON.stringify(this.layerBaseIdMapOptionsLogin));
				if (opts[id] === undefined)
					opts[id] = this.getTemplateGeoLayerBaseOption(this.layerBaseIdMapOptions[id]?.hidden ?? false);

				opts[id][key] = value;
				this.$emit('setLoginOption', 'layerBaseIdMapOptions', opts);

				if (key === 'hidden')
					this.$nextTick(this.layersApplyHidden);
			},
			layerDataChangeLoginOption(id, key, value) {
				const opts = JSON.parse(JSON.stringify(this.layerDataIdMapOptionsLogin));
				if (opts[id] === undefined)
					opts[id] = this.getTemplateGeoLayerDataOption(this.layerDataIdMapOptions[id]?.zoomMax ?? this.zoomMax, this.layerDataIdMapOptions[id]?.zoomMin ?? this.zoomMin);

				opts[id][key] = value;
				this.$emit('setLoginOption', 'layerDataIdMapOptions', opts);

				if (key === 'hidden')
					this.$nextTick(this.layersApplyHidden);

				if (['zoomMax', 'zoomMin'].includes(key))
					this.$nextTick(this.layersApplyZoomMinMax);
			},
			mapZoomChange(add, shiftClick) {
				const v = shiftClick ? 3 : 1;
				this.map.getView().setZoom(this.map.getView().getZoom() + (add ? v : v * -1));
			},
			mapZoomReset() {
				this.map.getView().setZoom(this.zoomDefault);
			},
			mapZoomUpdated() {
				this.zoom = this.map.getView().getZoom();
			},
			reloadDataLayers() {
				this.layersData.forEach(l => { l.data.refresh(); });
			},
			toolChange(tool) {
				// remove previous interactions
				if (this.interaction.draw) this.map.removeInteraction(this.interaction.draw);
				if (this.interaction.modify) this.map.removeInteraction(this.interaction.modify);

				if (this.toolActive === tool || tool === null) {
					this.toolActive = null;
					return;
				}

				if (tool === 'measure') {
					this.interaction.draw = new ol.interaction.Draw({
						type: 'LineString', maxPoints: 2, style: feature => {
							if (feature.getGeometry().getType() !== 'LineString')
								return undefined; // only style line itself

							const geom = feature.getGeometry();
							const length = ol.sphere.getLength(geom, { projection: this.map.getView().getProjection() });
							const coords = geom.getCoordinates();
							const coord0 = coords[0];
							const coord1 = coords[coords.length - 1];
							const angle = Math.atan2(coord1[1] - coord0[1], coord1[0] - coord0[0]);
							return [
								// line string (no geometry defined, used for line)
								new ol.style.Style({ stroke: new ol.style.Stroke({ color: '#fff', width: 4 }) }),
								new ol.style.Style({
									text: new ol.style.Text({
										text: this.getMetersReadable(length),
										font: 'bold 18px Calibri,sans-serif',
										fill: new ol.style.Fill({ color: '#000' }),
										overflow: true,
										placement: 'line',
										stroke: new ol.style.Stroke({ color: '#fff', width: 4 }),
									})
								}),
								// start/end points of line
								new ol.style.Style({
									geometry: _ => new ol.geom.MultiPoint([coord0, coord1]),
									image: new ol.style.RegularShape({
										points: 2, // 2 points make a line
										radius: 8, // height of line
										angle: angle * -1, // rotate line based on angle of feature
										fill: new ol.style.Fill({ color: '#fff' }),
										stroke: new ol.style.Stroke({ color: '#ffffff', width: 4 }),
									}),
								})
							];
						}
					});
					this.map.addInteraction(this.interaction.draw);
					this.toolActive = tool;
					return;
				}

				if (this.layerDataEditActive === false || !this.toolUseable[tool])
					return;

				const source = this.layerDataEditActive.data;
				const layerId = this.layerDataEditActive.id;
				const featureCreate = feature => this.set(layerId, [feature], false, false);
				const featuresModifyBegin = features => {
					this.historyFeaturesModifyBegin = [];
					for (const f of features) {
						const c = f.clone();
						c.setId(f.getId());
						this.historyFeaturesModifyBegin.push(c);
					}
				};
				const featuresModifyEnd = features => this.set(layerId, features, false, true);

				// register new interactions
				switch (tool) {
					case 'circle':
						this.interaction.draw = new ol.interaction.Draw({ type: 'Circle', source });
						this.interaction.draw.on('drawend', e => featureCreate(e.feature));
						this.map.addInteraction(this.interaction.draw);
						break;
					case 'delete':
						// delete uses regular 'select' interaction, which is always active
						break;
					case 'line':
						this.interaction.draw = new ol.interaction.Draw({ type: 'LineString', source });
						this.interaction.draw.on('drawend', e => featureCreate(e.feature));
						this.map.addInteraction(this.interaction.draw);
						break;
					case 'modify':
						this.interaction.modify = new ol.interaction.Modify({ source });
						this.interaction.modify.on('modifystart', e => featuresModifyBegin(e.features.getArray()));
						this.interaction.modify.on('modifyend', e => featuresModifyEnd(e.features.getArray()));
						this.map.addInteraction(this.interaction.modify);
						break;
					case 'point':
						this.interaction.draw = new ol.interaction.Draw({ type: 'Point', source });
						this.interaction.draw.on('drawend', e => featureCreate(e.feature));
						this.map.addInteraction(this.interaction.draw);
						break;
					case 'polygon':
						this.interaction.draw = new ol.interaction.Draw({ type: 'Polygon', source });
						this.interaction.draw.on('drawend', e => featureCreate(e.feature));
						this.map.addInteraction(this.interaction.draw);
						break;
					default:
						return console.error(`invalid tool '${tool}'`);
				}
				this.map.addInteraction(new ol.interaction.Snap({ source }));
				this.toolActive = tool;
			},

			// conversions GeoJSON (data is always EPSG:4326)
			geoJsonFrom(featureCollectionJson) {
				return this.geoJsonFormatter.readFeatures(featureCollectionJson, {
					dataProjection: 'EPSG:4326',
					featureProjection: this.map.getView().getProjection(),
				});
			},
			geoJsonTo(feature) {
				if (this.toolActive === 'circle') {
					// GeoJSON does not natively support Circle geometries, conversion to polygon is required
					feature.setGeometry(ol.geom.Polygon.fromCircle(feature.getGeometry()));
				}
				const featureJson = this.geoJsonFormatter.writeFeatureObject(feature, {
					dataProjection: 'EPSG:4326',
					featureProjection: this.map.getView().getProjection(),
				});
				// remove feature ID (not part of GeoJSON standard)
				delete featureJson.id;
				return featureJson;
			},

			// system
			reset() {
				if (this.map === null && this.isUsable) {
					this.map = new ol.Map({
						target: this.$refs.map,
						layers: [],
						controls: [], // remove default controls like zoom
						view: new ol.View({
							// lon/lat coordinates are assumed to be WGS 84 (EPSG:4326), we transform them to the view SRID
							center: ol.proj.fromLonLat(this.coordinatesStart, `EPSG:${this.viewSrid}`),
							maxZoom: this.zoomMax,
							minZoom: this.zoomMin,
							projection: `EPSG:${this.viewSrid}`,
							zoom: this.zoomDefault,
						}),
					});

					// zoom events
					this.map.getView().on('change:resolution', this.mapZoomUpdated);

					// default hover action
					this.interactionHover = new ol.interaction.Select({
						condition: ol.events.condition.pointerMove,
						filter: (_f, l) => this.toolHoverEnabled && l.get('id') === this.layerDataIdEdit,
						style: f => this.getFeatureStyle(this.layerDataIdEdit, f, true)
					});
					this.map.addInteraction(this.interactionHover);

					// click actions
					this.map.on('contextmenu', e => {
						// disable context menu, clear tool instead
						e.preventDefault();
						this.toolChange(null);
					});
					this.map.on('pointerdown', e => {
						if (e.originalEvent.button === 2) {
							// clear tool on right-click
							e.preventDefault();
							this.toolChange(null);
						}
					});
					this.map.on('pointermove', e => {
						if (e.dragging) return;

						let labelHoverNew = null;
						this.map.forEachFeatureAtPixel(e.pixel, f => {
							if (labelHoverNew !== null)
								return; // skip if hover is already used

							const labelFeature = f.get('label') ?? null;
							let size;
							switch (f.getGeometry().getType()) {
								case 'LineString':
									size = this.getMetersReadable(ol.sphere.getLength(f.getGeometry(), { projection: this.map.getView().getProjection() }));
									labelHoverNew = labelFeature !== null ? `${size}<br />${labelFeature}` : size;
									break;
								case 'Point':
									if (labelFeature !== null)
										labelHoverNew = labelFeature;
									break;
								case 'Polygon':
									size = this.getMetersReadable(ol.sphere.getArea(f.getGeometry(), { projection: this.map.getView().getProjection() }));
									labelHoverNew = labelFeature !== null ? `${size}²<br />${labelFeature}` : `${size}²`;
									break;
							}
						});

						if (this.labelHover !== labelHoverNew)
							this.labelHover = labelHoverNew;

						if (this.labelHover !== null) {
							this.labelHoverPosX = e.pixel[0] + 12;
							this.labelHoverPosY = e.pixel[1] + 12;
						}
					});
					this.map.on('singleclick', e => {
						let anyActionExecuted = false;

						// record open/delete
						this.map.forEachFeatureAtPixel(e.pixel, f => {
							if (this.layerDataEditActive === false)
								return;

							if (this.toolActive === 'delete') {
								anyActionExecuted = true;
								return this.delAsk(this.layerDataEditActive.id, f);
							}

							if (this.toolActive === null && this.toolUseable.select) {
								const l = this.layerDataEditActive;
								const data = l.data;
								if (data.getFeatures().includes(f) === undefined)
									return console.warn('cannot find feature to open in data sources');

								// open form for first valid feature with open-form action on layer
								const row = { indexRecordIds: f.get('indexRecordIds') };
								if (l.openForm !== null && row.indexRecordIds !== undefined) {
									anyActionExecuted = true;
									this.layerDataIdFormOpened = l.id;
									this.$emit('openForm', [row], [], false, null, l.openForm);
									// call layer changed to update feature styles which are affected by opened form
									return l.layer.changed();
								}
							}
						}, {
							layerFilter: l => l.get('id') === this.layerDataIdEdit
						});

						if (!anyActionExecuted && this.popUpFormInline !== null)
							this.$emit('closeInline');
					});

					// define data layers
					for (const l of this.layerDataDefinitions) {
						if (l.query === null || l.query.joins.length === 0) continue;

						const source = new ol.source.Vector({
							strategy: ol.loadingstrategy.bbox,
							loader: (extent) => {
								// arguments for bounding box filter: minX, minY, maxX, maxY, SRID
								const bboxFilterArgs = [{ value: extent[0] }, { value: extent[1] }, { value: extent[2] }, { value: extent[3] }, { value: this.viewSrid }];

								const filters = [{
									connector: 'AND',
									operator: '&&',
									index: l.indexData,
									side0: { brackets: 0, attributeId: l.attributeIdData, attributeIndex: l.indexData },
									side1: { brackets: 0, scalar: 'ST_MakeEnvelope', arguments: bboxFilterArgs }
								}];

								if (this.layerIdMapFilters[l.id] !== undefined && this.layerIdMapFilters[l.id].length !== 0)
									filters.push(this.getFiltersEncapsulated(this.layerIdMapFilters[l.id]));

								// first expression is geometry data attribute
								const expressions = [{ attributeId: l.attributeIdData, index: l.indexData }];

								// optional expressions (color, image, label)
								const expressionsOptMapIndex = {};

								if (l.attributeIdDataColor !== null) {
									expressionsOptMapIndex.colorFill = expressions.length;
									expressions.push({ attributeId: l.attributeIdDataColor, index: l.indexDataColor });
								}
								if (l.attributeIdDataImage !== null) {
									expressionsOptMapIndex.image = expressions.length;
									expressions.push({ attributeId: l.attributeIdDataImage, index: l.indexDataImage });
								}
								if (l.attributeIdDataLabel !== null) {
									expressionsOptMapIndex.label = expressions.length;
									expressions.push({ attributeId: l.attributeIdDataLabel, index: l.indexDataLabel });
								}

								return ws.send('data', 'get', {
									relationId: l.query.relationId,
									joins: l.query.joins,
									expressions,
									filters,
									getIds: true,
								}, true).then(res => {
									const featureCollectionJson = { type: 'FeatureCollection', features: [] };
									for (const r of res.payload.rows.filter(v => v.values[0] !== null)) {
										const feature = r.values[0];
										feature.properties.indexRecordIds = r.indexRecordIds;

										for (const k in expressionsOptMapIndex) {
											if (r.values[expressionsOptMapIndex[k]] !== null)
												feature.properties[k] = r.values[expressionsOptMapIndex[k]]
										}
										featureCollectionJson.features.push(feature);
									}

									// apply ID to features (unique in source), used by OL to discard duplicate features
									const features = this.geoJsonFrom(featureCollectionJson);
									features.forEach(f => { f.setId(f.get('indexRecordIds')[l.indexData]) });
									return features;
								}, this.$root.genericError);
							}
						});
						const layer = new ol.layer.Vector({
							source,
							style: f => this.getFeatureStyle(l.id, f, false),
						});
						layer.set('id', l.id);

						const atrData = this.attributeIdMap[l.attributeIdData];
						const isGeoMixed = this.isAttributeGeometryAll(atrData.content);
						const writableCreate = l.query.joins[0].applyCreate;
						const writableDelete = l.query.joins[0].applyDelete;
						const writableUpdate = l.query.joins[0].applyUpdate;

						this.layersData.push({
							...l,
							...{
								action: {
									create: writableCreate,
									delete: writableDelete,
									update: writableUpdate,
								},
								content: {
									lineString: isGeoMixed || this.isAttributeGeometryLineString(atrData.content),
									point: isGeoMixed || this.isAttributeGeometryPoint(atrData.content),
									polygon: isGeoMixed || this.isAttributeGeometryPolygon(atrData.content),
								},
								data: source,
								layer,
								readonly: !writableCreate && !writableDelete && !writableUpdate,
							},
						});
					}

					this.layersBase.forEach(l => { this.map.addLayer(l.layer); });
					this.layersData.forEach(l => { this.map.addLayer(l.layer); });

					// apply settings
					this.layersApplyHidden();
					this.layersApplyOrder();
					this.layersApplyZoomMinMax();
				}
			},

			// history
			historyAdd(action, layerId, features) {
				const entry = { action, features, layerId };
				this.historyUndo.push(entry);
			},
			historyUndoExec() {
				const entry = this.historyUndo.pop();
				switch (entry.action) {
					case 'create':
						this.del(entry.layerId, entry.features[0], true);
						break;
					case 'delete':
						{
							// undoing a delete requires resetting the record ID to 0 (new record)
							// since index record IDs are stored in feature, some data is restored (relationships in layer joins)
							//  this is necessary, as data index can be != 0
							const feature = entry.features[0];
							const indexRecordIds = feature.get('indexRecordIds');
							const layer = this.layerDataIdMap[entry.layerId];
							if (layer !== undefined && indexRecordIds?.[layer.indexData] !== undefined) {
								indexRecordIds[layer.indexData] = 0;
								feature.set('indexRecordIds', indexRecordIds);
								this.set(entry.layerId, [feature], true, false);
							}
						}
						break;
					case 'modify':
						this.set(entry.layerId, entry.features, true, true);
						break;
				}
			},

			// backend calls
			delAsk(layerId, feature) {
				if (this.skipDeleteWarning)
					return this.del(layerId, feature, false);

				this.deleteWaitFeature = feature;
				this.deleteWaitLayerId = layerId;
				this.showDeleteWarning = true;
			},
			delAskCont() {
				this.del(this.deleteWaitLayerId, this.deleteWaitFeature, false);
				this.showDeleteWarning = false;
			},
			del(layerId, feature, isFromHistory) {
				const layer = this.layerDataIdMap[layerId];
				if (layer === undefined)
					return;

				const indexRecordIds = feature.get('indexRecordIds');
				const featureId = indexRecordIds?.[layer.indexData];

				if (featureId === undefined || featureId === 0)
					return;

				const requests = [];
				for (const j of layer.query.joins) {
					const recordId = Number.isInteger(indexRecordIds?.[j.index]) ? indexRecordIds[j.index] : 0;
					if (recordId !== 0 && j.applyDelete)
						requests.push(ws.prepare('data', 'del', { relationId: j.relationId, recordId }));
				}
				if (requests.length === 0)
					return;

				ws.sendMultiple(requests, true).then(
					() => {
						const f = layer.data.getFeatureById(featureId);
						if (f) layer.data.removeFeature(f);

						if (!isFromHistory)
							this.historyAdd('delete', layerId, [feature]);
					},
					this.$root.genericError
				);
			},
			set(layerId, features, isFromHistory, isModify) {
				const layer = this.layerDataIdMap[layerId];
				if (layer === undefined)
					return;

				const requests = [];
				for (const feature of features) {
					const indexRecordIds = feature.get('indexRecordIds');
					const relationIndexMap = {};

					// prepare GeoJSON, we only include SRID property (taken from view)
					// other properties, like fill color or index record IDs, are removed (used for map handling, not data)
					const geoJson = this.geoJsonTo(feature);
					geoJson.properties = { srid: this.viewSrid };

					for (const j of layer.query.joins) {
						const recordId = Number.isInteger(indexRecordIds?.[j.index]) ? indexRecordIds[j.index] : 0;

						if (recordId === 0 && !j.applyCreate)
							continue;

						relationIndexMap[j.index] = {
							relationId: j.relationId,
							attributeId: j.attributeId,
							indexFrom: j.indexFrom,
							recordId,
							attributes: j.index !== layer.indexData ? [] : [{ attributeId: layer.attributeIdData, value: geoJson }],
						};
					}
					requests.push(ws.prepare('data', 'set', relationIndexMap));
				}
				if (requests.length === 0)
					return;

				ws.sendMultiple(requests, true).then((results) => {
					for (let i = 0, j = results.length; i < j; i++) {
						if (features[i] !== undefined) {
							features[i].set('indexRecordIds', results[i].payload.indexRecordIds);
							features[i].setId(results[i].payload.indexRecordIds[layer.indexData]);
						}
					}
					// handle undo history
					if (isModify) {
						if (isFromHistory) {
							for (let i = 0, j = features.length; i < j; i++) {
								const f = layer.data.getFeatureById(features[i].getId());
								if (f) f.setGeometry(features[i].getGeometry());
							}
						}
						else {
							this.historyAdd('modify', layerId, this.historyFeaturesModifyBegin);
						}
					} else {
						if (isFromHistory) layer.data.addFeatures(features);
						else this.historyAdd('create', layerId, features);
					}
				}, this.$root.genericError);
			},
		},
	};
});
