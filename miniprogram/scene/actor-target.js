'use strict'

// Some native WebGL canvases have an alpha channel but ignore the requested
// stencil or multisample buffer. Draw those canvases into RGBA + stencil at
// twice their physical size, then average the four samples on the GPU. The
// shader copies premultiplied colour and alpha together, including at edges.
const maxSamples = 8 * 1024 * 1024

function resolveProgram(gl) {
  const program = gl.createProgram()
  const shaders = []
  try {
    if (!program) throw Error('Could not create the actor resolve program')
    const sources = [
      [gl.VERTEX_SHADER, 'attribute vec2 pos; varying highp vec2 uv; void main(){uv=pos*.5+.5;gl_Position=vec4(pos,0.,1.);}'],
      [gl.FRAGMENT_SHADER, 'precision mediump float; varying highp vec2 uv; uniform sampler2D actor; void main(){gl_FragColor=texture2D(actor,uv);}']
    ]
    for (const [type, source] of sources) {
      const shader = gl.createShader(type)
      if (!shader) throw Error('Could not create the actor resolve shader')
      shaders.push(shader)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    return program
  } catch (error) {
    if (program) gl.deleteProgram(program)
    throw error
  } finally {
    for (const shader of shaders) gl.deleteShader(shader)
  }
}

function createActorTarget(gl) {
  const maxSize = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE))
  const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS)
  let framebuffer, texture, stencil, program, triangle, position, disposed = false, packed = false
  const target = {width:0,height:0,bind,present,dispose}

  function dispose() {
    if (disposed) return
    disposed = true
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    if (framebuffer) gl.deleteFramebuffer(framebuffer)
    if (stencil) gl.deleteRenderbuffer(stencil)
    if (texture) gl.deleteTexture(texture)
    if (triangle) gl.deleteBuffer(triangle)
    if (program) gl.deleteProgram(program)
  }

  try {
    program = resolveProgram(gl)
    position = gl.getAttribLocation(program, 'pos')
    triangle = gl.createBuffer()
    texture = gl.createTexture()
    framebuffer = gl.createFramebuffer()
    stencil = gl.createRenderbuffer()
    if (!triangle || !texture || !framebuffer || !stencil) throw Error('Could not allocate the actor framebuffer')
    gl.bindBuffer(gl.ARRAY_BUFFER, triangle)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW)
    gl.useProgram(program)
    gl.uniform1i(gl.getUniformLocation(program, 'actor'), 0)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindTexture(gl.TEXTURE_2D, null)
    return target
  } catch (error) {
    dispose()
    throw error
  }

  function resize(w, h) {
    if (!(w > 0 && h > 0) || w > maxSize || h > maxSize || w > viewport[0] || h > viewport[1] || w*h > maxSamples)
      throw Error('The antialiased actor target exceeds the available framebuffer size')
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.bindTexture(gl.TEXTURE_2D, null)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    gl.bindRenderbuffer(gl.RENDERBUFFER, stencil)
    if (!packed) {
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.STENCIL_INDEX8, w, h)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.STENCIL_ATTACHMENT, gl.RENDERBUFFER, stencil)
      packed = gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE
      if (packed) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.STENCIL_ATTACHMENT, gl.RENDERBUFFER, null)
    }
    if (packed) {
      // Packed depth/stencil is the required WebGL 1 combination on clients
      // that do not expose a standalone stencil attachment.
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_STENCIL, w, h)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, stencil)
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        throw Error('The actor framebuffer has no usable stencil attachment')
    }
    gl.bindRenderbuffer(gl.RENDERBUFFER, null)
    target.width = w
    target.height = h
  }

  function bind(outputWidth, outputHeight) {
    if (disposed) throw Error('The actor target has been released')
    // A begin with no following flush also removes the previous wearer.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.disable(gl.SCISSOR_TEST)
    gl.colorMask(true,true,true,true)
    gl.clearColor(0,0,0,0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    const w = outputWidth * 2, h = outputHeight * 2
    if (target.width !== w || target.height !== h) resize(w,h)
  }

  function present(xy, rgba) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.disable(gl.STENCIL_TEST)
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    gl.colorMask(true,true,true,true)
    gl.viewport(0,0,target.width/2,target.height/2)
    gl.useProgram(program)
    gl.disableVertexAttribArray(xy)
    gl.disableVertexAttribArray(rgba)
    gl.bindBuffer(gl.ARRAY_BUFFER, triangle)
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.bindTexture(gl.TEXTURE_2D, null)
    gl.disableVertexAttribArray(position)
  }
}

module.exports = { createActorTarget }
