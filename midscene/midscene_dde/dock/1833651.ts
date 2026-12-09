/**
 * 用例 PMSID: 1833651
 * 用例标题: 【任务栏】【托盘区域】【折叠区域】折叠图标hover效果
 * 生成时间: 2026-11-18
 * 用例编写人: UT003072（陈佳梅）
 * 追溯来源: intranet-fetch / K8 kb enrich case id=1833651
 * PMS 模块: /V25_2500（测试部专用）/A类核心模块/DDE/任务栏/折叠区域
 */

describe('1833651-【任务栏】【托盘区域】【折叠区域】折叠图标hover效果', () => {
  let pasi73Env;

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    const { snapshotPasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    pasi73Env = await snapshotPasi73Env(system);
    await uos.showDesktop();
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise((resolve) => setTimeout(resolve, 500));
  });

  test('1833651-【任务栏】【托盘区域】【折叠区域】折叠图标hover效果', async ({ device, agent, uos, system }) => {
    console.log('开始执行用例 1833651: 【任务栏】【托盘区域】【折叠区域】折叠图标hover效果');

    const foldPrompt = '任务栏托盘区域中圆圈内有>箭头的折叠图标（折叠/展开托盘按钮）';
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const size = await system.exec("xdpyinfo | awk '/dimensions:/{print $2; exit}'");
    const mm = (size.stdout || '').trim().match(/(\d+)x(\d+)/);
    if (!mm) throw new Error('获取屏幕分辨率失败');
    const screenW = Number(mm[1]);
    const screenH = Number(mm[2]);
    const awayX = Math.round(screenW / 2);
    const awayY = Math.round(screenH / 3);
    const tmp = '/tmp/pasi73-fold-hover';

    const shot = async (name) => {
      const png = `${tmp}-${name}.png`;
      await system.exec(
        `ffmpeg -y -loglevel error -f x11grab -draw_mouse 0 -video_size ${screenW}x${screenH} -i :0 -frames:v 1 ${png}`
      );
      await system.exec(
        `ffmpeg -y -loglevel error -f x11grab -draw_mouse 0 -video_size ${screenW}x${screenH} -i :0 -frames:v 1 ` +
        `-vf format=gray -f rawvideo -pix_fmt gray ${tmp}-${name}.raw`
      );
      return png;
    };
    const tooltipDelta = async (name) => {
      const locate = await system.exec(
        `python3 -c "` +
        `w=${screenW};h=${screenH};` +
        `a=open('${tmp}-full-before.raw','rb').read();b=open('${tmp}-${name}.raw','rb').read();` +
        `pts=[(x,y) for y in range(h-100,h-40) for x in range(int(w*0.6),w) if abs(a[y*w+x]-b[y*w+x])>25];` +
        `print('COUNT='+str(len(pts)));` +
        `print('CX='+str(sum(x for x,y in pts)//len(pts))) if pts else None` +
        `"`
      );
      const text = String(locate.stdout || '');
      const countMatch = text.match(/COUNT=(\d+)/);
      const cxMatch = text.match(/CX=(\d+)/);
      return {
        count: countMatch ? Number(countMatch[1]) : 0,
        cx: cxMatch ? Number(cxMatch[1]) : 0,
        text,
      };
    };
    const cropMd5 = async (src, name, w, h, x, y) => {
      const out = `${tmp}-${name}.png`;
      await system.exec(`ffmpeg -y -loglevel error -i ${src} -vf "crop=${w}:${h}:${x}:${y}" ${out}`);
      const result = await system.exec(`md5sum ${out}`);
      return String(result.stdout || '').trim().split(/\s+/)[0];
    };
    const assertAi = async (text, expected) => {
      for (let i = 1; i <= 2; i++) {
        const got = await agent.aiBoolean(text, { deepThink: true });
        if (got === expected) return;
        if (i === 2) throw new Error(`视觉断言失败（期望 ${expected}）：${text}`);
        await sleep(1000);
      }
    };

    // 步骤 1: 鼠标先移出，记录折叠图标区域和提示区域基线
    await system.exec(`xdotool mousemove ${awayX} ${awayY}`);
    await sleep(700);
    const beforePng = await shot('full-before');

    // 参考 dock 目录折叠区域用例：用像素签名定位“圆圈+内部箭头”折叠按钮，避免 AI 小图标误判
    const detect = await system.exec(`python3 -c "
w=${screenW};h=${screenH}
data=open('${tmp}-full-before.raw','rb').read()
def comps(mask):
 seen=set()
 out=[]
 for p in list(mask):
  if p in seen: continue
  st=[p]
  seen.add(p)
  c=[]
  while st:
   x,y=st.pop()
   c.append((x,y))
   for dx in (-1,0,1):
    for dy in (-1,0,1):
     q=(x+dx,y+dy)
     if q in mask and q not in seen:
      seen.add(q)
      st.append(q)
  out.append(c)
 return out
def bbox(c):
 xs=[p[0] for p in c]
 ys=[p[1] for p in c]
 return min(xs),max(xs),min(ys),max(ys)
found=[]
for bx in range(int(w*0.72),w-30,4):
 for by in range(h-46,h-38,4):
  bw,bh=30,30
  corners=[data[(by+dy)*w+(bx+dx)] for dx,dy in ((0,0),(bw-1,0),(0,bh-1),(bw-1,bh-1))]
  bg=sum(corners)/4
  mask={(x,y) for y in range(by,by+bh) for x in range(bx,bx+bw) if abs(data[y*w+x]-bg)>45}
  cs=comps(mask)
  for ring in cs:
   x0,x1,y0,y1=bbox(ring)
   rw,rh=x1-x0+1,y1-y0+1
   if not (11<=rw<=18 and 11<=rh<=18 and abs(rw-rh)<=3 and 25<=len(ring)<=100): continue
   for chev in cs:
    if chev is ring: continue
    a0,a1,b0,b1=bbox(chev)
    cw,chh=a1-a0+1,b1-b0+1
    if 3<=cw<=7 and 6<=chh<=12 and 12<=len(chev)<=38 and a0>=x0 and a1<=x1 and b0>=y0 and b1<=y1:
     found.append(((x0+x1)//2,(y0+y1)//2))
     break
if found:
 x,y=sorted(set(found))[0]
 print('CX='+str(x))
 print('CY='+str(y))
"`);
    const detectText = String(detect.stdout || '');
    const cxMatch = detectText.match(/CX=(\d+)/);
    const cyMatch = detectText.match(/CY=(\d+)/);
    if (!cxMatch || !cyMatch) {
      throw new Error(`未通过像素签名定位到圆圈+箭头折叠图标：${detectText}`);
    }
    const cx = Number(cxMatch[1]);
    const cy = Number(cyMatch[1]);

    // 鼠标移入折叠图标；以“折叠托盘”提示像素变化确认命中
    await system.exec(`xdotool mousemove ${cx} ${cy}`);
    await sleep(1200);
    const hoverPng = await shot('full-hover');
    const delta = await tooltipDelta('full-hover');
    if (delta.count === 0) {
      throw new Error(`鼠标移入折叠图标后未触发提示：${delta.text}`);
    }
    console.log(`折叠图标中心：x=${cx} y=${cy}（像素签名定位），提示像素变化=${delta.count}`);

    const beforeIcon = await cropMd5(beforePng, 'icon-before', 40, 40, cx - 20, cy - 20);
    const hoverIcon = await cropMd5(hoverPng, 'icon-hover', 40, 40, cx - 20, cy - 20);
    // 期望 1: 折叠图标有 hover 底色（图标裁剪区像素变化），且任务栏外正上方即时展示“折叠托盘”
    if (hoverIcon === beforeIcon) {
      throw new Error('折叠图标 hover 后图标区域像素未发生变化，缺少 hover 底色效果');
    }
    await assertAi('任务栏上方即时显示“折叠托盘”提示文字', true);

    // 步骤 2: 鼠标移出到折叠图标外
    await system.exec(`xdotool mousemove ${awayX} ${awayY}`);
    await sleep(900);
    const outPng = await shot('full-out');
    const outIcon = await cropMd5(outPng, 'icon-out', 40, 40, cx - 20, cy - 20);
    // 期望 2: hover 底色效果和 tips 即时消失
    if (outIcon !== beforeIcon) {
      throw new Error('鼠标移出后折叠图标 hover 底色未恢复');
    }
    await assertAi('折叠托盘提示和折叠图标hover底色均已消失', true);

    // 步骤 3: 多次鼠标移入移出折叠图标
    for (let i = 1; i <= 3; i++) {
      await system.exec(`xdotool mousemove ${awayX} ${awayY}`);
      await sleep(500);
      const iterBeforePng = await shot(`full-before-${i}`);
      const iterBeforeIcon = await cropMd5(iterBeforePng, `icon-before-${i}`, 40, 40, cx - 20, cy - 20);

      await system.exec(`xdotool mousemove ${cx} ${cy}`);
      await sleep(1000);
      const iterHoverPng = await shot(`full-hover-${i}`);
      const iterHoverIcon = await cropMd5(iterHoverPng, `icon-hover-${i}`, 40, 40, cx - 20, cy - 20);
      if (iterHoverIcon === iterBeforeIcon) {
        throw new Error(`第${i}次移入：折叠图标 hover 底色未出现`);
      }
      await assertAi(`第${i}次移入：任务栏上方显示“折叠托盘”提示`, true);

      await system.exec(`xdotool mousemove ${awayX} ${awayY}`);
      await sleep(800);
      const iterOutPng = await shot(`full-out-${i}`);
      const iterOutIcon = await cropMd5(iterOutPng, `icon-out-${i}`, 40, 40, cx - 20, cy - 20);
      if (iterOutIcon !== iterBeforeIcon) {
        throw new Error(`第${i}次移出：折叠图标 hover 底色未即时消失`);
      }
      await assertAi(`第${i}次移出：折叠托盘提示和hover底色均已消失`, true);
    }

    console.log('用例 1833651 执行完毕');
  }, { timeout: 900000, tags: ['1833651', 'level3'] });

  afterEach(async ({ device, agent, uos, system }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
  });

  afterAll(async ({ uos, device, agent, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
    await uos.showDesktop();
  });
});
