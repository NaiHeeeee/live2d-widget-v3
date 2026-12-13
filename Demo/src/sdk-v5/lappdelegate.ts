/**
 * Copyright(c) Live2D Inc. All rights reserved.
 *
 * Use of this source code is governed by the Live2D Open Software license
 * that can be found at https://www.live2d.com/eula/live2d-open-software-license-agreement_en.html.
 */

import { CubismFramework, Option } from '@framework/live2dcubismframework';

import * as LAppDefine from './lappdefine';
import { LAppLive2DManager } from './lapplive2dmanager';
import { LAppPal } from './lapppal';
import { LAppTextureManager } from './lapptexturemanager';
import { LAppView } from './lappview';
import { canvas, gl } from './lappglmanager';

export let s_instance: LAppDelegate = null;
export let frameBuffer: WebGLFramebuffer = null;

/**
 * アプリケーションクラス。
 * Cubism SDKの管理を行う。
 */
export class LAppDelegate {
  /**
   * クラスのインスタンス（シングルトン）を返す。
   * インスタンスが生成されていない場合は内部でインスタンスを生成する。
   *
   * @return クラスのインスタンス
   */
  public static getInstance(): LAppDelegate {
    if (s_instance == null) {
      s_instance = new LAppDelegate();
    }

    return s_instance;
  }

  /**
   * クラスのインスタンス（シングルトン）を解放する。
   */
  public static releaseInstance(): void {
    if (s_instance != null) {
      s_instance.release();
    }

    s_instance = null;
  }

  /**
   * APPに必要な物を初期化する。
   */
  public initialize(): boolean {
    // キャンバスを DOM に追加
    // document.body.appendChild(canvas);

    if (LAppDefine.CanvasSize === 'auto') {
      this._resizeCanvas();
    } else {
      canvas.width = LAppDefine.CanvasSize.width;
      canvas.height = LAppDefine.CanvasSize.height;
    }

    if (!frameBuffer) {
      frameBuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    }

    // 透過設定
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // AppViewの初期化
    this._view.initialize();

    // Cubism SDKの初期化
    this.initializeCubism();

    return true;
  }

  /**
   * Resize canvas and re-initialize view.
   */
  public onResize(): void {
    this._resizeCanvas();
    this._view.initialize();
    this._view.initializeSprite();
  }

  /**
   * 解放する。
   */
  public release(): void {
    this.stopRendering?.();
    this._textureManager.release();
    this._textureManager = null;

    this._view.release();
    this._view = null;

    // リソースを解放
    LAppLive2DManager.releaseInstance();

    // Cubism SDKの解放
    CubismFramework.dispose();
  }

  private stopRendering?: () => void;

  /**
   * 実行処理。
   */
  public run(): void {
    this.stopRendering?.();
    const manager = LAppLive2DManager.getInstance();
    const events = new AbortController();
    const options = { passive: true, signal: events.signal };
    let pointer: PointerEvent | null = null;
    let press: PointerEvent | null = null;
    let resetTimer = 0;
    let lastTap = -Infinity;
    const reset = () => {
      window.clearTimeout(resetTimer);
      pointer = press = null;
      manager.onDrag(0, 0);
    };
    const moved = (e: PointerEvent) =>
      press && Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) > 8;
    const position = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return {
        x: this._view.transformViewX((e.clientX - rect.left) * canvas.width / rect.width),
        y: this._view.transformViewY((e.clientY - rect.top) * canvas.height / rect.height)
      };
    };
    canvas.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      press = pointer = e;
      canvas.setPointerCapture(e.pointerId);
    }, options);
    window.addEventListener('pointermove', e => {
      if (!visible || !e.isPrimary || (e.pointerType !== 'mouse' && e.target !== canvas)) return;
      if (moved(e)) press = null;
      pointer = e;
    }, options);
    canvas.addEventListener('pointerup', e => {
      if (press?.pointerId !== e.pointerId) return;
      const tap = !moved(e) && e.timeStamp - press.timeStamp < 650;
      press = null;
      if (!tap || e.timeStamp - lastTap < 400) return;
      const point = position(e);
      if (!point) return;
      lastTap = e.timeStamp;
      manager.onTap(point.x, point.y);
    }, options);
    canvas.addEventListener('pointercancel', reset, options);
    document.documentElement.addEventListener('pointerleave', reset, options);
    window.addEventListener('blur', reset, options);
    let visible = true;
    let frame = 0;
    const loop = (): void => {
      // インスタンスの有無の確認
      if (s_instance == null || gl.isContextLost()) {
        return;
      }

      if (pointer) {
        const point = position(pointer);
        pointer = null;
        if (point) {
          const scale = Math.max(1, Math.hypot(point.x, point.y));
          manager.onDrag(point.x / scale, point.y / scale);
          window.clearTimeout(resetTimer);
          resetTimer = window.setTimeout(reset, 1800);
        }
      }

      // 時間更新
      LAppPal.updateTime();

      // 画面の初期化（alpaha：不透明度改为0）
      gl.clearColor(0.0, 0.0, 0.0, 0.0);

      // 深度テストを有効化
      gl.enable(gl.DEPTH_TEST);

      // 近くにある物体は、遠くにある物体を覆い隠す
      gl.depthFunc(gl.LEQUAL);

      // カラーバッファや深度バッファをクリアする
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.clearDepth(1.0);

      // 透過設定
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      // 描画更新
      this._view.render();

      // ループのために再帰呼び出し
      frame = requestAnimationFrame(loop);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (!visible || document.hidden || !canvas.getClientRects().length) return reset();
      LAppPal.updateTime();
      frame = requestAnimationFrame(loop);
    };
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pageshow', sync, options);
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    resize?.observe(canvas);
    const viewport = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(entries => {
          visible = entries[entries.length - 1].isIntersecting;
          sync();
        })
      : null;
    viewport?.observe(canvas);
    this.stopRendering = () => {
      events.abort();
      reset();
      cancelAnimationFrame(frame);
      resize?.disconnect();
      viewport?.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
    sync();
  }

  /**
   * シェーダーを登録する。
   */
  public createShader(): WebGLProgram {
    // バーテックスシェーダーのコンパイル
    const vertexShaderId = gl.createShader(gl.VERTEX_SHADER);

    if (vertexShaderId == null) {
      LAppPal.printMessage('failed to create vertexShader');
      return null;
    }

    const vertexShader: string =
      'precision mediump float;' +
      'attribute vec3 position;' +
      'attribute vec2 uv;' +
      'varying vec2 vuv;' +
      'void main(void)' +
      '{' +
      '   gl_Position = vec4(position, 1.0);' +
      '   vuv = uv;' +
      '}';

    gl.shaderSource(vertexShaderId, vertexShader);
    gl.compileShader(vertexShaderId);

    // フラグメントシェーダのコンパイル
    const fragmentShaderId = gl.createShader(gl.FRAGMENT_SHADER);

    if (fragmentShaderId == null) {
      LAppPal.printMessage('failed to create fragmentShader');
      return null;
    }

    const fragmentShader: string =
      'precision mediump float;' +
      'varying vec2 vuv;' +
      'uniform sampler2D texture;' +
      'void main(void)' +
      '{' +
      '   gl_FragColor = texture2D(texture, vuv);' +
      '}';

    gl.shaderSource(fragmentShaderId, fragmentShader);
    gl.compileShader(fragmentShaderId);

    // プログラムオブジェクトの作成
    const programId = gl.createProgram();
    gl.attachShader(programId, vertexShaderId);
    gl.attachShader(programId, fragmentShaderId);

    gl.deleteShader(vertexShaderId);
    gl.deleteShader(fragmentShaderId);

    // リンク
    gl.linkProgram(programId);

    gl.useProgram(programId);

    return programId;
  }

  /**
   * View情報を取得する。
   */
  public getView(): LAppView {
    return this._view;
  }

  public getTextureManager(): LAppTextureManager {
    return this._textureManager;
  }

  /**
   * 获取canvas的blob数据
   */
  public getCanvasBlob(): Promise<Blob> {
    this._view.render();
    return new Promise((resolve, reject) => {
      try {
        canvas.toBlob(
          blob => {
            resolve(blob);
          },
          'image/png',
          1.0
        );
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * コンストラクタ
   */
  constructor() {
    this._isEnd = false;

    this._cubismOption = new Option();
    this._view = new LAppView();
    this._textureManager = new LAppTextureManager();
  }

  /**
   * Cubism SDKの初期化
   */
  public initializeCubism(): void {
    // setup cubism
    this._cubismOption.logFunction = LAppPal.printMessage;
    this._cubismOption.loggingLevel = LAppDefine.CubismLoggingLevel;
    CubismFramework.startUp(this._cubismOption);

    // initialize cubism
    CubismFramework.initialize();

    // load model
    LAppLive2DManager.getInstance();

    LAppPal.updateTime();

    this._view.initializeSprite();
  }

  /**
   * Resize the canvas to fill the screen.
   */
  private _resizeCanvas(): void {
    canvas.width = canvas.clientWidth * window.devicePixelRatio;
    canvas.height = canvas.clientHeight * window.devicePixelRatio;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  }

  _cubismOption: Option; // Cubism SDK Option
  _view: LAppView; // View情報
  _isEnd: boolean; // APP終了しているか
  _textureManager: LAppTextureManager; // テクスチャマネージャー
}
