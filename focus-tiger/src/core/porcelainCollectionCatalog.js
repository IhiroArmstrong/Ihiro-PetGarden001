/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pure catalog for the 59 approved porcelain keepsake assets in
 * /ui/collection-objects/ (Armstrong 2026-12-27, #2741). Data only: no storage
 * keys, no redemption logic, no UI wiring. Display is original colour with no
 * darkening or desaturation filter.
 */

export const PORCELAIN_COLLECTION_ASSET_BASE = '/ui/collection-objects/';

export const PORCELAIN_COLLECTION_DISPLAY = Object.freeze({
  originalColor: true,
  filter: 'none'
});

/** @type {ReadonlyArray<Readonly<{ id: string, titleKey: string, descriptionKey: string }>>} */
export const PORCELAIN_COLLECTION_SERIES = Object.freeze([
  Object.freeze({
    id: 'blue-white',
    titleKey: 'PORCELAIN_COLLECTION_SERIES_BLUE_WHITE_TITLE',
    descriptionKey: 'PORCELAIN_COLLECTION_SERIES_BLUE_WHITE_DESC'
  }),
  Object.freeze({
    id: 'blue-white-underglaze-red',
    titleKey: 'PORCELAIN_COLLECTION_SERIES_BLUE_WHITE_UNDERGLAZE_RED_TITLE',
    descriptionKey: 'PORCELAIN_COLLECTION_SERIES_BLUE_WHITE_UNDERGLAZE_RED_DESC'
  }),
  Object.freeze({
    id: 'celadon',
    titleKey: 'PORCELAIN_COLLECTION_SERIES_CELADON_TITLE',
    descriptionKey: 'PORCELAIN_COLLECTION_SERIES_CELADON_DESC'
  }),
  Object.freeze({
    id: 'jun-kiln-flambe',
    titleKey: 'PORCELAIN_COLLECTION_SERIES_JUN_KILN_FLAMBE_TITLE',
    descriptionKey: 'PORCELAIN_COLLECTION_SERIES_JUN_KILN_FLAMBE_DESC'
  }),
  Object.freeze({
    id: 'langyao-red',
    titleKey: 'PORCELAIN_COLLECTION_SERIES_LANGYAO_RED_TITLE',
    descriptionKey: 'PORCELAIN_COLLECTION_SERIES_LANGYAO_RED_DESC'
  }),
  Object.freeze({
    id: 'qingbai',
    titleKey: 'PORCELAIN_COLLECTION_SERIES_QINGBAI_TITLE',
    descriptionKey: 'PORCELAIN_COLLECTION_SERIES_QINGBAI_DESC'
  }),
  Object.freeze({
    id: 'red-glaze',
    titleKey: 'PORCELAIN_COLLECTION_SERIES_RED_GLAZE_TITLE',
    descriptionKey: 'PORCELAIN_COLLECTION_SERIES_RED_GLAZE_DESC'
  }),
  Object.freeze({
    id: 'tixi-carved',
    titleKey: 'PORCELAIN_COLLECTION_SERIES_TIXI_CARVED_TITLE',
    descriptionKey: 'PORCELAIN_COLLECTION_SERIES_TIXI_CARVED_DESC'
  }),
  Object.freeze({
    id: 'white-porcelain',
    titleKey: 'PORCELAIN_COLLECTION_SERIES_WHITE_PORCELAIN_TITLE',
    descriptionKey: 'PORCELAIN_COLLECTION_SERIES_WHITE_PORCELAIN_DESC'
  }),
  Object.freeze({
    id: 'wucai-polychrome',
    titleKey: 'PORCELAIN_COLLECTION_SERIES_WUCAI_POLYCHROME_TITLE',
    descriptionKey: 'PORCELAIN_COLLECTION_SERIES_WUCAI_POLYCHROME_DESC'
  }),
]);

/**
 * @typedef {{
 *   id: string,
 *   seriesId: string,
 *   file: string,
 *   src: string,
 *   nameKey: string,
 *   descriptionKey: string,
 *   display: Readonly<{ originalColor: boolean, filter: string }>
 * }} PorcelainCollectionObject
 */

/** @type {ReadonlyArray<PorcelainCollectionObject>} */
export const PORCELAIN_COLLECTION_OBJECTS = Object.freeze([
  Object.freeze({
    id: 'porcelain.blue-white.0926-2671',
    seriesId: 'blue-white',
    file: 'blue-white-0926-2671.png',
    src: '/ui/collection-objects/blue-white-0926-2671.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_0926_2671_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_0926_2671_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.blue-white.0926-6724',
    seriesId: 'blue-white',
    file: 'blue-white-0926-6724.png',
    src: '/ui/collection-objects/blue-white-0926-6724.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_0926_6724_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_0926_6724_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.blue-white.0927-2889',
    seriesId: 'blue-white',
    file: 'blue-white-0927-2889.png',
    src: '/ui/collection-objects/blue-white-0927-2889.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_0927_2889_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_0927_2889_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.blue-white.0927-3071',
    seriesId: 'blue-white',
    file: 'blue-white-0927-3071.png',
    src: '/ui/collection-objects/blue-white-0927-3071.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_0927_3071_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_0927_3071_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.blue-white.0927-9513',
    seriesId: 'blue-white',
    file: 'blue-white-0927-9513.png',
    src: '/ui/collection-objects/blue-white-0927-9513.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_0927_9513_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_0927_9513_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.blue-white-underglaze-red.0927-2120',
    seriesId: 'blue-white-underglaze-red',
    file: 'blue-white-underglaze-red-0927-2120.png',
    src: '/ui/collection-objects/blue-white-underglaze-red-0927-2120.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_UNDERGLAZE_RED_0927_2120_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_UNDERGLAZE_RED_0927_2120_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.blue-white-underglaze-red.0927-2174',
    seriesId: 'blue-white-underglaze-red',
    file: 'blue-white-underglaze-red-0927-2174.png',
    src: '/ui/collection-objects/blue-white-underglaze-red-0927-2174.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_UNDERGLAZE_RED_0927_2174_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_UNDERGLAZE_RED_0927_2174_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.blue-white-underglaze-red.0927-4129',
    seriesId: 'blue-white-underglaze-red',
    file: 'blue-white-underglaze-red-0927-4129.png',
    src: '/ui/collection-objects/blue-white-underglaze-red-0927-4129.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_UNDERGLAZE_RED_0927_4129_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_UNDERGLAZE_RED_0927_4129_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.blue-white-underglaze-red.0927-5674',
    seriesId: 'blue-white-underglaze-red',
    file: 'blue-white-underglaze-red-0927-5674.png',
    src: '/ui/collection-objects/blue-white-underglaze-red-0927-5674.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_UNDERGLAZE_RED_0927_5674_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_BLUE_WHITE_UNDERGLAZE_RED_0927_5674_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0926-1686',
    seriesId: 'celadon',
    file: 'celadon-0926-1686.png',
    src: '/ui/collection-objects/celadon-0926-1686.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_1686_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_1686_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0926-1944',
    seriesId: 'celadon',
    file: 'celadon-0926-1944.png',
    src: '/ui/collection-objects/celadon-0926-1944.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_1944_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_1944_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0926-1945',
    seriesId: 'celadon',
    file: 'celadon-0926-1945.png',
    src: '/ui/collection-objects/celadon-0926-1945.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_1945_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_1945_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0926-2292',
    seriesId: 'celadon',
    file: 'celadon-0926-2292.png',
    src: '/ui/collection-objects/celadon-0926-2292.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_2292_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_2292_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0926-2443',
    seriesId: 'celadon',
    file: 'celadon-0926-2443.png',
    src: '/ui/collection-objects/celadon-0926-2443.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_2443_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_2443_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0926-4099',
    seriesId: 'celadon',
    file: 'celadon-0926-4099.png',
    src: '/ui/collection-objects/celadon-0926-4099.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_4099_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_4099_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0926-4427',
    seriesId: 'celadon',
    file: 'celadon-0926-4427.png',
    src: '/ui/collection-objects/celadon-0926-4427.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_4427_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_4427_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0926-4758',
    seriesId: 'celadon',
    file: 'celadon-0926-4758.png',
    src: '/ui/collection-objects/celadon-0926-4758.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_4758_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_4758_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0926-9625',
    seriesId: 'celadon',
    file: 'celadon-0926-9625.png',
    src: '/ui/collection-objects/celadon-0926-9625.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_9625_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0926_9625_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0927-1356',
    seriesId: 'celadon',
    file: 'celadon-0927-1356.png',
    src: '/ui/collection-objects/celadon-0927-1356.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_1356_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_1356_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0927-1919',
    seriesId: 'celadon',
    file: 'celadon-0927-1919.png',
    src: '/ui/collection-objects/celadon-0927-1919.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_1919_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_1919_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0927-1937',
    seriesId: 'celadon',
    file: 'celadon-0927-1937.png',
    src: '/ui/collection-objects/celadon-0927-1937.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_1937_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_1937_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0927-2366',
    seriesId: 'celadon',
    file: 'celadon-0927-2366.png',
    src: '/ui/collection-objects/celadon-0927-2366.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_2366_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_2366_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0927-3188',
    seriesId: 'celadon',
    file: 'celadon-0927-3188.png',
    src: '/ui/collection-objects/celadon-0927-3188.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_3188_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_3188_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0927-3323',
    seriesId: 'celadon',
    file: 'celadon-0927-3323.png',
    src: '/ui/collection-objects/celadon-0927-3323.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_3323_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_3323_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0927-3778',
    seriesId: 'celadon',
    file: 'celadon-0927-3778.png',
    src: '/ui/collection-objects/celadon-0927-3778.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_3778_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_3778_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0927-4356',
    seriesId: 'celadon',
    file: 'celadon-0927-4356.png',
    src: '/ui/collection-objects/celadon-0927-4356.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_4356_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_4356_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0927-5008',
    seriesId: 'celadon',
    file: 'celadon-0927-5008.png',
    src: '/ui/collection-objects/celadon-0927-5008.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_5008_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_5008_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0927-6727',
    seriesId: 'celadon',
    file: 'celadon-0927-6727.png',
    src: '/ui/collection-objects/celadon-0927-6727.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_6727_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_6727_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0927-7617',
    seriesId: 'celadon',
    file: 'celadon-0927-7617.png',
    src: '/ui/collection-objects/celadon-0927-7617.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_7617_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_7617_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.celadon.0927-8773',
    seriesId: 'celadon',
    file: 'celadon-0927-8773.png',
    src: '/ui/collection-objects/celadon-0927-8773.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_8773_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_CELADON_0927_8773_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.jun-kiln-flambe.0927-3257',
    seriesId: 'jun-kiln-flambe',
    file: 'jun-kiln-flambe-0927-3257.png',
    src: '/ui/collection-objects/jun-kiln-flambe-0927-3257.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_JUN_KILN_FLAMBE_0927_3257_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_JUN_KILN_FLAMBE_0927_3257_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.jun-kiln-flambe.0927-6316',
    seriesId: 'jun-kiln-flambe',
    file: 'jun-kiln-flambe-0927-6316.png',
    src: '/ui/collection-objects/jun-kiln-flambe-0927-6316.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_JUN_KILN_FLAMBE_0927_6316_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_JUN_KILN_FLAMBE_0927_6316_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.langyao-red.0926-1096',
    seriesId: 'langyao-red',
    file: 'langyao-red-0926-1096.png',
    src: '/ui/collection-objects/langyao-red-0926-1096.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_LANGYAO_RED_0926_1096_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_LANGYAO_RED_0926_1096_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.langyao-red.0926-6637',
    seriesId: 'langyao-red',
    file: 'langyao-red-0926-6637.png',
    src: '/ui/collection-objects/langyao-red-0926-6637.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_LANGYAO_RED_0926_6637_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_LANGYAO_RED_0926_6637_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.langyao-red.0926-7431',
    seriesId: 'langyao-red',
    file: 'langyao-red-0926-7431.png',
    src: '/ui/collection-objects/langyao-red-0926-7431.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_LANGYAO_RED_0926_7431_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_LANGYAO_RED_0926_7431_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.qingbai.0926-3864',
    seriesId: 'qingbai',
    file: 'qingbai-porcelain-0926-3864.png',
    src: '/ui/collection-objects/qingbai-porcelain-0926-3864.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_QINGBAI_PORCELAIN_0926_3864_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_QINGBAI_PORCELAIN_0926_3864_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.red-glaze.0927-2110',
    seriesId: 'red-glaze',
    file: 'red-glaze-0927-2110.png',
    src: '/ui/collection-objects/red-glaze-0927-2110.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_RED_GLAZE_0927_2110_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_RED_GLAZE_0927_2110_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.red-glaze.0927-6943',
    seriesId: 'red-glaze',
    file: 'red-glaze-0927-6943.png',
    src: '/ui/collection-objects/red-glaze-0927-6943.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_RED_GLAZE_0927_6943_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_RED_GLAZE_0927_6943_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.red-glaze.0927-8019',
    seriesId: 'red-glaze',
    file: 'red-glaze-0927-8019.png',
    src: '/ui/collection-objects/red-glaze-0927-8019.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_RED_GLAZE_0927_8019_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_RED_GLAZE_0927_8019_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.red-glaze.0927-9999',
    seriesId: 'red-glaze',
    file: 'red-glaze-0927-9999.png',
    src: '/ui/collection-objects/red-glaze-0927-9999.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_RED_GLAZE_0927_9999_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_RED_GLAZE_0927_9999_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.tixi-carved.0926-3752',
    seriesId: 'tixi-carved',
    file: 'tixi-carved-porcelain-0926-3752.png',
    src: '/ui/collection-objects/tixi-carved-porcelain-0926-3752.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0926_3752_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0926_3752_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.tixi-carved.0926-5686',
    seriesId: 'tixi-carved',
    file: 'tixi-carved-porcelain-0926-5686.png',
    src: '/ui/collection-objects/tixi-carved-porcelain-0926-5686.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0926_5686_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0926_5686_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.tixi-carved.0926-7542',
    seriesId: 'tixi-carved',
    file: 'tixi-carved-porcelain-0926-7542.png',
    src: '/ui/collection-objects/tixi-carved-porcelain-0926-7542.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0926_7542_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0926_7542_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.tixi-carved.0926-9391',
    seriesId: 'tixi-carved',
    file: 'tixi-carved-porcelain-0926-9391.png',
    src: '/ui/collection-objects/tixi-carved-porcelain-0926-9391.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0926_9391_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0926_9391_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.tixi-carved.0927-2307',
    seriesId: 'tixi-carved',
    file: 'tixi-carved-porcelain-0927-2307.png',
    src: '/ui/collection-objects/tixi-carved-porcelain-0927-2307.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0927_2307_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0927_2307_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.tixi-carved.0927-3683',
    seriesId: 'tixi-carved',
    file: 'tixi-carved-porcelain-0927-3683.png',
    src: '/ui/collection-objects/tixi-carved-porcelain-0927-3683.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0927_3683_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0927_3683_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.tixi-carved.0927-4567',
    seriesId: 'tixi-carved',
    file: 'tixi-carved-porcelain-0927-4567.png',
    src: '/ui/collection-objects/tixi-carved-porcelain-0927-4567.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0927_4567_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0927_4567_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.tixi-carved.0927-5011',
    seriesId: 'tixi-carved',
    file: 'tixi-carved-porcelain-0927-5011.png',
    src: '/ui/collection-objects/tixi-carved-porcelain-0927-5011.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0927_5011_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0927_5011_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.tixi-carved.0927-5344',
    seriesId: 'tixi-carved',
    file: 'tixi-carved-porcelain-0927-5344.png',
    src: '/ui/collection-objects/tixi-carved-porcelain-0927-5344.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0927_5344_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0927_5344_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.tixi-carved.0927-8725',
    seriesId: 'tixi-carved',
    file: 'tixi-carved-porcelain-0927-8725.png',
    src: '/ui/collection-objects/tixi-carved-porcelain-0927-8725.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0927_8725_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_TIXI_CARVED_PORCELAIN_0927_8725_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.white-porcelain.0926-1915',
    seriesId: 'white-porcelain',
    file: 'white-porcelain-0926-1915.png',
    src: '/ui/collection-objects/white-porcelain-0926-1915.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_WHITE_PORCELAIN_0926_1915_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_WHITE_PORCELAIN_0926_1915_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.white-porcelain.0926-8682',
    seriesId: 'white-porcelain',
    file: 'white-porcelain-0926-8682.png',
    src: '/ui/collection-objects/white-porcelain-0926-8682.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_WHITE_PORCELAIN_0926_8682_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_WHITE_PORCELAIN_0926_8682_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.white-porcelain.0927-7544',
    seriesId: 'white-porcelain',
    file: 'white-porcelain-0927-7544.png',
    src: '/ui/collection-objects/white-porcelain-0927-7544.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_WHITE_PORCELAIN_0927_7544_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_WHITE_PORCELAIN_0927_7544_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.white-porcelain.0927-9095',
    seriesId: 'white-porcelain',
    file: 'white-porcelain-0927-9095.png',
    src: '/ui/collection-objects/white-porcelain-0927-9095.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_WHITE_PORCELAIN_0927_9095_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_WHITE_PORCELAIN_0927_9095_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.wucai-polychrome.0927-1129',
    seriesId: 'wucai-polychrome',
    file: 'wucai-polychrome-0927-1129.png',
    src: '/ui/collection-objects/wucai-polychrome-0927-1129.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_WUCAI_POLYCHROME_0927_1129_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_WUCAI_POLYCHROME_0927_1129_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.wucai-polychrome.0927-1961',
    seriesId: 'wucai-polychrome',
    file: 'wucai-polychrome-0927-1961.png',
    src: '/ui/collection-objects/wucai-polychrome-0927-1961.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_WUCAI_POLYCHROME_0927_1961_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_WUCAI_POLYCHROME_0927_1961_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.wucai-polychrome.0927-6327',
    seriesId: 'wucai-polychrome',
    file: 'wucai-polychrome-0927-6327.png',
    src: '/ui/collection-objects/wucai-polychrome-0927-6327.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_WUCAI_POLYCHROME_0927_6327_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_WUCAI_POLYCHROME_0927_6327_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.wucai-polychrome.0927-8017',
    seriesId: 'wucai-polychrome',
    file: 'wucai-polychrome-0927-8017.png',
    src: '/ui/collection-objects/wucai-polychrome-0927-8017.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_WUCAI_POLYCHROME_0927_8017_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_WUCAI_POLYCHROME_0927_8017_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
  Object.freeze({
    id: 'porcelain.wucai-polychrome.0927-8389',
    seriesId: 'wucai-polychrome',
    file: 'wucai-polychrome-0927-8389.png',
    src: '/ui/collection-objects/wucai-polychrome-0927-8389.png',
    nameKey: 'PORCELAIN_COLLECTION_OBJECT_WUCAI_POLYCHROME_0927_8389_NAME',
    descriptionKey: 'PORCELAIN_COLLECTION_OBJECT_WUCAI_POLYCHROME_0927_8389_DESC',
    display: PORCELAIN_COLLECTION_DISPLAY
  }),
]);

function cloneObject(item) {
  return { ...item, display: { ...item.display } };
}

/** @returns {PorcelainCollectionObject[]} shallow copies, catalog order */
export function listPorcelainCollectionObjects() {
  return PORCELAIN_COLLECTION_OBJECTS.map(cloneObject);
}

/**
 * @param {string} id
 * @returns {PorcelainCollectionObject | null}
 */
export function getPorcelainCollectionObjectById(id) {
  const found = PORCELAIN_COLLECTION_OBJECTS.find((item) => item.id === id);
  return found ? cloneObject(found) : null;
}

/**
 * @param {string} seriesId
 * @returns {PorcelainCollectionObject[]}
 */
export function listPorcelainCollectionObjectsBySeries(seriesId) {
  return PORCELAIN_COLLECTION_OBJECTS.filter((item) => item.seriesId === seriesId).map(cloneObject);
}

/** @returns {Array<{ id: string, titleKey: string, descriptionKey: string, count: number }>} */
export function listPorcelainCollectionSeries() {
  return PORCELAIN_COLLECTION_SERIES.map((entry) => ({
    ...entry,
    count: PORCELAIN_COLLECTION_OBJECTS.filter((item) => item.seriesId === entry.id).length
  }));
}
