/**
 * Lightweight WebGL capability probe for shared Studio 3D viewports.
 * Detects software rasterizers (SwiftShader / llvmpipe / Software) so
 * resolution, shadow quality, and frame pacing degrade gracefully.
 */

export interface RendererCapabilityProfile {
  isSoftwareGl: boolean;
  maxResolution: number;
  antialias: boolean;
  enableShadows: boolean;
  shadowQuality: 'low' | 'medium' | 'high';
}

let cachedProfile: RendererCapabilityProfile | null = null;

export function detectRendererCapabilities(): RendererCapabilityProfile {
  if (cachedProfile) return cachedProfile;

  let isSoftwareGl = false;
  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      const gl =
        canvas.getContext('webgl2') ||
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl');
      if (gl && 'getExtension' in gl && 'getParameter' in gl) {
        const webgl = gl as WebGLRenderingContext;
        const dbg = webgl.getExtension('WEBGL_debug_renderer_info');
        const rendererStr = String(
          dbg
            ? webgl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
            : webgl.getParameter(webgl.RENDERER)
        ).toLowerCase();
        isSoftwareGl =
          rendererStr.includes('swiftshader') ||
          rendererStr.includes('llvmpipe') ||
          rendererStr.includes('software');
      }
    } catch {
      isSoftwareGl = false;
    }
  }

  cachedProfile = {
    isSoftwareGl,
    maxResolution: isSoftwareGl ? 1 : 2,
    antialias: !isSoftwareGl,
    enableShadows: !isSoftwareGl,
    shadowQuality: isSoftwareGl ? 'low' : 'high',
  };
  return cachedProfile;
}
