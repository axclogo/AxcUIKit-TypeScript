// G6 measures text through canvas pixel data. The shared happy-dom stub has no pixels, so this adds blank ones.
const base = HTMLCanvasElement.prototype.getContext;
const context = base.call(document.createElement('canvas'), '2d') as CanvasRenderingContext2D;
const rich = new Proxy(context, {
	get: (target, key) => {
		if (key === 'getImageData')
			return (_x: number, _y: number, w: number, h: number) => ({
				data: new Uint8ClampedArray(Math.max(1, w * h * 4)),
			});
		if (key === 'measureText') return (value: string) => ({ width: value.length * 7 });
		return Reflect.get(target, key) as unknown;
	},
});
Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => rich });
export {};
