// Builds the Ferris moods used in the blog's question and tip blocks.
// Every mood starts from the same 3D Ferris as the Enactor cover image (scripts/ferris/ferris-3d.png).
// The clapperboard is removed, then each mood adds a mouth, eyebrows and a small 3D prop.
// The props are path-traced in WebGL so they share the soft clay look.
// Usage: node scripts/build-ferris.mjs [outDir] [samples]
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const here = dirname(fileURLToPath(import.meta.url));
const [outDir = "src/assets/ferris", samples = "96"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });

const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
const INK = "#1b1a33"; // the navy of Ferris's eyes

/** The base Ferris without the clapperboard it holds in the cover image. */
async function cleanBase() {
	const { data, info } = await sharp(join(here, "ferris/ferris-3d.png"))
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });
	const { width: W } = info;
	const [RW, RH] = [290, 335]; // the corner that holds the board and the raised claw
	const removed = new Uint8Array(W * RH);
	for (let y = 0; y < RH - 5; y++) {
		for (let x = 0; x < RW - 5; x++) {
			const i = (y * W + x) * 4;
			if (data[i + 3] === 0) continue;
			const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
			const max = Math.max(r, g, b);
			const min = Math.min(r, g, b);
			// Below the board, only the gap between the pincers still shows it.
			const mayBeBoard = y < 262 || (x > 35 && x < 125);
			const orange = r === max && max - min > 34 && r - b > 40 && (max - min) / max > 0.16;
			if (mayBeBoard && !orange) {
				removed[y * W + x] = 1;
				data[i + 3] = 0;
			}
		}
	}
	// The new edge still carries a little of the board's colour, so pull it in by a pixel or two.
	const near = (x, y, d) => {
		for (let dy = -d; dy <= d; dy++) {
			for (let dx = -d; dx <= d; dx++) {
				const [xx, yy] = [x + dx, y + dy];
				if (xx >= 0 && yy >= 0 && xx < RW && yy < RH && removed[yy * W + xx]) return true;
			}
		}
		return false;
	};
	const alpha = new Uint8Array(W * RH);
	for (let y = 0; y < RH; y++) {
		for (let x = 0; x < RW; x++) {
			const a = data[(y * W + x) * 4 + 3];
			alpha[y * W + x] = a === 0 || near(x, y, 1) ? 0 : near(x, y, 2) ? 0.55 * a : a;
		}
	}
	for (let y = 0; y < RH; y++)
		for (let x = 0; x < RW; x++) data[(y * W + x) * 4 + 3] = alpha[y * W + x];
	return {
		png: await sharp(data, { raw: info }).png().toBuffer(),
		width: info.width,
		height: info.height,
	};
}

const PROPS = ["question", "drop", "star", "bulb"];
const SIZE = 640;

const frag = (prop) => `#version 300 es
precision highp float;
precision highp int;
#define PROP ${prop}
uniform float uFrame;
uniform vec2 uRes;
out vec4 outColor;

const float PI = 3.14159265;
uint seed;
float rnd(){ seed = seed*747796405u+2891336453u; uint w=((seed>>((seed>>28u)+4u))^seed)*277803737u; w=(w>>22u)^w; return float(w)/4294967295.0; }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*h*k/6.; }
float cone(vec3 p, vec3 a, vec3 b, float r1, float r2){
  vec3 ba=b-a; float l2=dot(ba,ba), rr=r1-r2, a2=l2-rr*rr, il2=1./l2;
  vec3 pa=p-a; float y=dot(pa,ba), z=y-l2; vec3 xv=pa*l2-ba*y; float x2=dot(xv,xv);
  float y2=y*y*l2, z2=z*z*l2, k=sign(rr)*rr*rr*x2;
  if(sign(z)*a2*z2>k) return sqrt(x2+z2)*il2-r2;
  if(sign(y)*a2*y2<k) return sqrt(x2+y2)*il2-r1;
  return (sqrt(x2*a2*il2)+y*rr)*il2-r1;
}
vec2 U(vec2 a, vec2 b){ return a.x<b.x?a:b; }

// x: distance, y: material. 3 bulb glass, 4 water, 5 gold, 6 metal
vec2 map(vec3 p){
#if PROP==0
  float d=1e3;
  vec3 prev=vec3(0.);
  for(int i=0;i<=10;i++){
    float a=radians(mix(165.,-55.,float(i)/10.));
    vec3 c=vec3(.40*cos(a),.48+.40*sin(a),0.);
    if(i>0) d=min(d,cone(p,prev,c,.155,.155));
    prev=c;
  }
  d=smin(d,cone(p,prev,vec3(0.,-.10,0.),.155,.155),.06);
  d=smin(d,cone(p,vec3(0.,-.10,0.),vec3(0.,-.27,0.),.155,.155),.06);
  d=min(d,length(p-vec3(0.,-.72,0.))-.19);
  return vec2(d,5.);
#elif PROP==1
  return vec2(cone(p,vec3(.04,-.42,0.),vec3(-.10,.80,0.),.46,.03),4.);
#elif PROP==2
  vec3 q=abs(p/.95);
  float d=min(cone(q,vec3(0.),vec3(0.,1.,0.),.30,.05),cone(q,vec3(0.),vec3(.8,0.,0.),.30,.05));
  return vec2(smin(d,length(q)-.3,.25)*.95,5.);
#else
  vec3 q=(p-vec3(0.,.30,0.))/1.35;
  float glass=smin(length(q)-.40,cone(q,vec3(0.,-.2,0.),vec3(0.,-.42,0.),.24,.17),.16);
  float y=q.y+.56;
  float cap=max(length(q.xz)-(.185+.016*cos(y*62.)),abs(y)-.13)-.02;
  return U(vec2(glass*1.35,3.),vec2(cap*1.05,6.));
#endif
}
vec3 normal(vec3 p){ vec2 e=vec2(.0012,-.0012);
  return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x); }
float march(vec3 o, vec3 d, float tmax, int steps, out float m){
  float t=0.; m=-1.;
  for(int i=0;i<steps;i++){ vec2 h=map(o+d*t); if(h.x<.0009){ m=h.y; return t; } t+=h.x*.85; if(t>tmax) break; }
  return -1.;
}
vec3 sky(vec3 d){
  vec3 c=mix(vec3(.50,.42,.42),vec3(.92,.95,1.05),smoothstep(-.7,.9,d.y));
  c+=vec3(1.0,.92,.82)*2.2*smoothstep(.80,.97,dot(d,normalize(vec3(-.45,.75,.6))));   // softbox
  c+=vec3(1.0,.72,.50)*1.3*smoothstep(.62,.95,dot(d,normalize(vec3(.95,.25,-.55)))); // rim
  c+=vec3(.75,.80,1.0)*1.0*smoothstep(.62,.95,dot(d,normalize(vec3(-.95,.2,-.6))));
  return c;
}
vec3 albedo(vec3 p, float m, out float rough, out float coat, out vec3 emit){
  rough=.2; coat=.04; emit=vec3(0.);
  if(m<3.5){ rough=.08; coat=.05; float k=smoothstep(-.4,.8,p.y); emit=mix(vec3(1.0,.30,.01),vec3(1.0,.50,.05),k)*.50; return vec3(.90,.50,.06); }
  if(m<4.5){ rough=.05; coat=.06; emit=vec3(.01,.07,.18); return vec3(.08,.38,.90); }
  if(m<5.5){ emit=vec3(.20,.08,.0); return vec3(.95,.42,.02); }
  rough=.18; coat=.45; return vec3(.55,.57,.62);
}
vec3 cosDir(vec3 n){ float z=rnd()*2.-1., a=rnd()*2.*PI, r=sqrt(1.-z*z); return normalize(n+vec3(r*cos(a),r*sin(a),z)*.999); }

void main(){
  seed=uint(gl_FragCoord.x)*1973u+uint(gl_FragCoord.y)*9277u+uint(uFrame)*26699u+1u;
  rnd(); rnd();
  vec2 uv=(gl_FragCoord.xy+vec2(rnd(),rnd())-.5*uRes)/uRes.y;
  vec3 ro=vec3(0.,0.,13.);
  vec3 rd=normalize(vec3(uv,-5.2));
  ro+=rd*10.;
  vec3 col=vec3(0.), thr=vec3(1.); float alpha=0.;
  vec3 L0=normalize(vec3(-.50,.95,.85));
  for(int b=0;b<3;b++){
    float m; float t=march(ro,rd,6.,90,m);
    if(t<0.){ if(b>0) col+=thr*sky(rd)*.62; break; }
    if(b==0) alpha=1.;
    vec3 p=ro+rd*t, n=normal(p);
    float rough,coat; vec3 em; vec3 al=albedo(p,m,rough,coat,em);
    col+=thr*em;
    float fr=coat+(1.-coat)*pow(1.-max(dot(n,-rd),0.),5.)*.9;
    vec3 o=p+n*.004;
    if(rnd()<fr){
      vec3 h=normalize(n+rough*rough*1.6*(vec3(rnd(),rnd(),rnd())*2.-1.));
      rd=reflect(rd,h); if(dot(rd,n)<0.) rd=reflect(rd,n);
      if(m>5.5) thr*=vec3(.8,.82,.88);
      ro=o; continue;
    }
    thr*=al;
    vec3 l=normalize(L0+.28*(vec3(rnd(),rnd(),rnd())*2.-1.));
    float dif=max(dot(n,l),0.);
    if(dif>0.){ float mm; float s=march(o+n*.01,l,5.,50,mm)<0.?1.:0.; col+=thr*vec3(1.,.95,.88)*dif*s; }
    rd=cosDir(n); ro=o;
  }
  col=min(col,vec3(6.));
  outColor=vec4(col*alpha,alpha);
}`;

/** Path-traces each prop to a transparent PNG, cropped to the prop. */
async function renderProps() {
	const args = ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"];
	const browser = await chromium
		.launch({ channel: "chrome-beta", args })
		.catch(() => chromium.launch({ args }));
	const props = {};
	for (const [index, name] of PROPS.entries()) {
		const page = await browser.newPage();
		await page.setContent(`<!doctype html><canvas id=c width=${SIZE} height=${SIZE}></canvas>`);
		const url = await page.evaluate(
			async ({ fs, S, N }) => {
				const gl = document
					.getElementById("c")
					.getContext("webgl2", { preserveDrawingBuffer: true, premultipliedAlpha: false });
				gl.getExtension("EXT_color_buffer_float");
				gl.getExtension("EXT_float_blend");
				const vs = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0,1); }`;
				const show = `#version 300 es
precision highp float; uniform sampler2D t; out vec4 o;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec4 c=texelFetch(t,ivec2(gl_FragCoord.xy),0); float n=max(c.a,1e-4); vec3 k=c.rgb/n; k=mix(aces(k*.72),min(k,1.),.35);
k=mix(12.92*k,1.055*pow(max(k,0.),vec3(1./2.4))-.055,step(.0031308,k)); o=vec4(k,c.a/${N.toFixed(1)}); }`;
				const prog = (f) => {
					const p = gl.createProgram();
					for (const [type, source] of [
						[gl.VERTEX_SHADER, vs],
						[gl.FRAGMENT_SHADER, f],
					]) {
						const sh = gl.createShader(type);
						gl.shaderSource(sh, source);
						gl.compileShader(sh);
						if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
							throw new Error(gl.getShaderInfoLog(sh));
						gl.attachShader(p, sh);
					}
					gl.bindAttribLocation(p, 0, "a");
					gl.linkProgram(p);
					if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
					return p;
				};
				gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
				gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
				gl.enableVertexAttribArray(0);
				gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
				const tex = gl.createTexture();
				gl.bindTexture(gl.TEXTURE_2D, tex);
				gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, S, S);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
				gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
				gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
				gl.viewport(0, 0, S, S);
				gl.clearColor(0, 0, 0, 0);
				gl.clear(gl.COLOR_BUFFER_BIT);
				const p = prog(fs);
				gl.useProgram(p);
				gl.uniform2f(gl.getUniformLocation(p, "uRes"), S, S);
				// Each pass adds one sample per pixel. The final pass divides by the count.
				gl.enable(gl.BLEND);
				gl.blendFunc(gl.ONE, gl.ONE);
				const px = new Float32Array(4);
				for (let i = 0; i < N; i++) {
					gl.uniform1f(gl.getUniformLocation(p, "uFrame"), i);
					gl.drawArrays(gl.TRIANGLES, 0, 3);
					gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); // wait for the GPU, so work never queues up
					await new Promise((r) => setTimeout(r));
				}
				gl.disable(gl.BLEND);
				gl.bindFramebuffer(gl.FRAMEBUFFER, null);
				gl.useProgram(prog(show));
				gl.drawArrays(gl.TRIANGLES, 0, 3);
				if (gl.isContextLost()) throw new Error("WebGL context lost");
				return document.getElementById("c").toDataURL("image/png");
			},
			{ fs: frag(index), S: SIZE, N: Number(samples) },
		);
		props[name] = await sharp(Buffer.from(url.split(",")[1], "base64"))
			.trim({ threshold: 1 })
			.png()
			.toBuffer();
		await page.close();
	}
	await browser.close();
	return props;
}

/** A prop scaled to `h` pixels tall and centred on (cx, cy), in the base image's pixels. */
async function place(png, { cx, cy, h, rot = 0 }) {
	const sized = await sharp(png).resize({ height: h }).png().toBuffer();
	const { data, info } = await sharp(sized)
		.rotate(rot, { background: CLEAR })
		.png()
		.toBuffer({ resolveWithObject: true });
	return {
		input: data,
		left: Math.round(PAD.left + cx - info.width / 2),
		top: Math.round(PAD.top + cy - info.height / 2),
	};
}

// Eyebrows are short and stubby, in a dark shell brown that reads softer than the eye navy.
const brow = (d) =>
	`<path d="${d}" fill="none" stroke="#4d150c" stroke-width="13" stroke-linecap="round"/>`;
const stroke = (d, width = 8) =>
	`<path d="${d}" fill="none" stroke="${INK}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

// Coordinates are pixels in the base image. The eyes are centred on (416, 453) and (556, 453).
const MOODS = {
	curious: {
		face: `<ellipse cx="486" cy="495" rx="8.5" ry="10.5" fill="${INK}"/>`,
		over: [["question", { cx: 158, cy: 118, h: 205, rot: 8 }]],
	},
	skeptical: {
		face:
			brow("M402 387 L432 389") + brow("M541 371 Q556 362 571 369") + stroke("M469 499 L503 494"),
	},
	worried: {
		face:
			brow("M404 389 Q419 380 432 374") +
			brow("M540 374 Q553 380 568 389") +
			stroke("M469 503 Q486 486 503 503"),
		over: [["drop", { cx: 652, cy: 318, h: 84, rot: -8 }]],
	},
	gotit: {
		face: `<path d="M467 485 H505 Q505 513 486 513 Q467 513 467 485 Z" fill="${INK}"/><ellipse cx="486" cy="510" rx="10" ry="5.5" fill="#f0605a"/>`,
		over: [
			["star", { cx: 150, cy: 118, h: 160 }],
			["star", { cx: 262, cy: 196, h: 70 }],
			["star", { cx: 50, cy: 62, h: 64 }],
			["star", { cx: 748, cy: 168, h: 84 }],
		],
	},
	tip: {
		face: stroke("M469 491 Q486 507 503 491"),
		under: [["bulb", { cx: 84, cy: 182, h: 218, rot: -9 }]],
		glow: { cx: 74, cy: 128, r: 138 },
	},
};

const base = await cleanBase();
// Room around Ferris for the props and the bulb's glow. Every mood gets the same canvas, so he stays one size.
const PAD = { left: 70, top: 40 };
const [W, H] = [base.width + PAD.left, base.height + PAD.top];
const svg = (body) => ({
	input: Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><g transform="translate(${PAD.left} ${PAD.top})">${body}</g></svg>`,
	),
	left: 0,
	top: 0,
});
const glow = ({ cx, cy, r }, strength) =>
	`<defs><radialGradient id="g"><stop offset="0" stop-color="#ffe066" stop-opacity="${0.75 * strength}"/><stop offset="0.45" stop-color="#ffc933" stop-opacity="${0.3 * strength}"/><stop offset="1" stop-color="#ffb41f" stop-opacity="0"/></radialGradient></defs><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#g)"/>`;
const props = await renderProps();
for (const [name, mood] of Object.entries(MOODS)) {
	const placed = (list = []) => Promise.all(list.map(([prop, at]) => place(props[prop], at)));
	const layers = [
		...(mood.glow ? [svg(glow(mood.glow, 1))] : []),
		...(await placed(mood.under)),
		{ input: base.png, left: PAD.left, top: PAD.top },
		svg(mood.face),
		...(await placed(mood.over)),
		// A second, fainter pass lets the light spill onto the bulb and the claw.
		...(mood.glow ? [svg(glow(mood.glow, 0.3))] : []),
	];
	const full = await sharp({ create: { width: W, height: H, channels: 4, background: CLEAR } })
		.composite(layers)
		.png()
		.toBuffer();
	await sharp(full)
		.resize(480)
		.webp({ quality: 90, alphaQuality: 95 })
		.toFile(join(outDir, `${name}.webp`));
	console.log(name);
}
