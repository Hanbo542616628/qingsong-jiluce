const {brotliCompressSync, constants} = require('node:zlib')

// WeChat's mini-program package accepts .br resources. Keep the bytes of the
// WebP image intact for Canvas after FileSystemManager.readCompressedFile.
function packageMotionImage(webp) {
  return brotliCompressSync(webp, {params: {[constants.BROTLI_PARAM_QUALITY]: 1}})
}

module.exports = {packageMotionImage}
