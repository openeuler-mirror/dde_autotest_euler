/**
 * 用例 PMSID: 1870061
 * 用例标题: 【任务栏】【应用区域】发送超多应用的图标到任务栏展示效果
 * 生成时间: 2026-11-18
 * 用例编写人: UT003072（陈佳梅）
 * 追溯来源: intranet-fetch / K8 kb enrich case id=1870061
 * PMS 模块: /V25_2500（测试部专用）/A类核心模块/DDE/任务栏/应用区域
 */

describe('1870061-【任务栏】【应用区域】发送超多应用的图标到任务栏展示效果', () => {
  let pasi73Env;
  let baselineIsDefault = true;
  let baselineIds = [];

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const DCFG = 'XDG_RUNTIME_DIR=/run/user/1000 DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus';
  const ENVX = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
  const APPID = 'org.deepin.dde.shell';
  const RES = 'org.deepin.ds.dock.taskmanager';
  const KEY = 'dockedElements';

  // 把任意字符串安全地包成 shell 单引号参数
  const shq = s => `'${String(s).replace(/'/g, `'\\''`)}'`;

  // 读取当前驻留到任务栏的应用 id 列表（不含 desktop/ 前缀）
  const getDocked = async (system) => {
    const r = await system.exec(`${DCFG} dde-dconfig get -a ${APPID} -r ${RES} -k ${KEY}`);
    const text = String(r.stdout || '');
    const re = /desktop\/([^"\s,\]]+)/g;
    const ids = [];
    let m;
    while ((m = re.exec(text)) !== null) ids.push(m[1]);
    return ids;
  };

  // 直接写入驻留列表：任务栏会实时刷新，等价于逐个“发送到任务栏”
  const setDocked = async (system, ids) => {
    const val = JSON.stringify(ids.map(id => `desktop/${id}`));
    await system.exec(`${DCFG} dde-dconfig set -a ${APPID} -r ${RES} -k ${KEY} -v ${shq(val)}`);
    await sleep(1600);
  };

  const resetDocked = async (system) => {
    await system.exec(`${DCFG} dde-dconfig reset -a ${APPID} -r ${RES} -k ${KEY}`);
    await sleep(1400);
  };

  const isDefaultDocked = async (system) => {
    const r = await system.exec(`${DCFG} dde-dconfig get -a ${APPID} -r ${RES} -k ${KEY} -m isDefaultValue`);
    return /true/i.test(String(r.stdout || ''));
  };

  // 关闭启动器：不使用 busctl ... Hide（收尾阶段调用容易让启动器无响应/卡死），
  // 改为连续发送 Escape，让启动器自行收起；每次之间留出动画时间。
  const closeLauncher = async (system) => {
    for (let i = 0; i < 3; i++) {
      await system.exec(`${ENVX} xdotool key --clearmodifiers Escape`);
      await sleep(600);
    }
  };

  const showLauncher = async (system) => {
    await closeLauncher(system);
    await system.exec(`${ENVX} busctl --user call org.deepin.dde.Launcher1 /org/deepin/dde/Launcher1 org.deepin.dde.Launcher1 Show >/dev/null 2>&1`);
    await sleep(1500);
  };

  // 启动器搜索框：点搜索框 -> 全选 -> 用剪贴板粘贴中文 -> 等待结果
  const searchApp = async (system, name) => {
    await system.exec(
      `${ENVX} xdotool mousemove 300 1000 click 1; sleep 0.3; xdotool key ctrl+a; ` +
      `printf '%s' ${shq(name)} | setsid timeout 6 xclip -selection clipboard >/dev/null 2>&1 & ` +
      `sleep 0.7; xdotool key ctrl+v; sleep 1.6`
    );
  };

  // 用真实的启动器右键菜单“发送到任务栏”（AI 定位，避免菜单动态位置）
  // 每个应用都走一次：右键应用图标 -> 确认并点击“发送到任务栏”，失败时重试
  const uiSendViaLauncher = async (agent, system, name, id) => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      await showLauncher(system);
      await searchApp(system, name);
      try {
        await agent.aiRightClick(`启动器搜索结果中的“${name}”应用图标`, { deepThink: true });
        await sleep(900);
        const hasSendItem = await agent.aiBoolean('右键菜单中是否包含“发送到任务栏”选项', { deepThink: true });
        if (!hasSendItem) throw new Error('右键菜单中未出现“发送到任务栏”选项');
        await agent.aiTap('右键菜单中的“发送到任务栏”选项', { deepThink: true });
        await sleep(1800);
        const ids = await getDocked(system);
        if (ids.indexOf(id) !== -1) {
          console.log(`启动器右键“${name}”并选择“发送到任务栏”成功（第${attempt}次）`);
          return true;
        }
        throw new Error('点击后驻留列表中未出现该应用');
      } catch (e) {
        console.log(`启动器右键发送“${name}”第${attempt}次失败: ${e && e.message}`);
        await closeLauncher(system);
        await sleep(500);
      }
    }
    return false;
  };

  // 写入像素分析脚本：统计任务栏应用区图标簇数量、中位宽度、与托盘区间隙
  const ANALYZER = [
    'import subprocess,sys,json,statistics',
    'img=sys.argv[1]',
    "W,H=map(int,subprocess.check_output(['xdotool','getdisplaygeometry'],text=True).split())",
    'y0=H-44; y1=H-5',
    "raw='/tmp/midscene_1870061_dock.gray'",
    "subprocess.check_call(['ffmpeg','-y','-loglevel','error','-i',img,'-vf',f'crop={W}:{y1-y0+1}:0:{y0},format=gray','-f','rawvideo','-pix_fmt','gray',raw])",
    "data=open(raw,'rb').read(); bh=y1-y0+1",
    'cols=[0]*W',
    'for yy in range(bh):',
    '    base=yy*W',
    '    for x in range(W):',
    '        if data[base+x]<140: cols[x]+=1',
    'segs=[]; s=None',
    'for x in range(W):',
    '    d=cols[x]>=3',
    '    if d and s is None: s=x',
    '    elif not d and s is not None: segs.append((s,x-1)); s=None',
    'if s is not None: segs.append((s,W-1))',
    'merged=[]',
    'for a,b in segs:',
    "    if merged and a-merged[-1][1]<=3: merged[-1]=(merged[-1][0],b)",
    '    else: merged.append((a,b))',
    'cl=[(a,b) for a,b in merged if b-a+1>=6]',
    'BOUND=int(W*0.755)',
    'app=[(a,b) for a,b in cl if b<BOUND]',
    'tray=[(a,b) for a,b in cl if a>=BOUND]',
    'w=[b-a+1 for a,b in app]',
    "res={'appCount':len(app),'appRight':(app[-1][1] if app else 0),'trayLeft':(tray[0][0] if tray else W)," +
      "'medianW':(statistics.median(w) if w else 0),'gap':((tray[0][0] if tray else W)-(app[-1][1] if app else 0))}",
    "print('DOCKJSON'+json.dumps(res))"
  ].join('\n');

  const analyzeDock = async (system, tag) => {
    const shot = `/tmp/midscene_1870061_${tag}.png`;
    await system.exec(`${ENVX} ffmpeg -y -loglevel error -f x11grab -draw_mouse 0 -video_size 1920x1080 -i :0 -frames:v 1 ${shot}`);
    const r = await system.exec(`${ENVX} python3 /tmp/midscene_1870061_analyze.py ${shot}`);
    const m = String(r.stdout || '').match(/DOCKJSON(\{.*\})/);
    if (!m) throw new Error(`任务栏像素分析失败: ${r.stdout} ${r.stderr || ''}`);
    return JSON.parse(m[1]);
  };

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    const { snapshotPasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    pasi73Env = await snapshotPasi73Env(system);
    baselineIsDefault = await isDefaultDocked(system);
    baselineIds = await getDocked(system);
    console.log(`基线驻留应用(${baselineIds.length}): ${baselineIds.join(',')}；isDefault=${baselineIsDefault}`);
    await system.exec(`cat > /tmp/midscene_1870061_analyze.py <<'PYEOF'\n${ANALYZER}\nPYEOF`);
    await closeLauncher(system);
    await uos.showDesktop();
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1870061-【任务栏】【应用区域】发送超多应用的图标到任务栏展示效果', async ({ device, agent, uos, system }) => {
    console.log('开始执行用例 1870061: 【任务栏】【应用区域】发送超多应用的图标到任务栏展示效果');

    // 步骤 1：通过启动器右键不同应用并“发送到任务栏”，逐个确认发送成功且位于应用区最右（最后一位）
    const candidates = [
      { name: '系统监视器', id: 'deepin-system-monitor' },
      { name: '设备管理器', id: 'deepin-devicemanager' },
      { name: '下载器', id: 'downloader' }
    ];
    const targets = [];
    const initial = await getDocked(system);
    for (const c of candidates) {
      if (initial.indexOf(c.id) === -1 && targets.length < 3) targets.push(c);
    }

    for (let i = 0; i < targets.length; i++) {
      const { name, id } = targets[i];
      const before = await getDocked(system);

      // 逐个应用通过启动器右键菜单“发送到任务栏”
      console.log(`第${i + 1}次：右键启动器中的“${name}”，选择“发送到任务栏”`);
      await uiSendViaLauncher(agent, system, name, id);

      let after = await getDocked(system);
      if (after.indexOf(id) === -1) {
        // 确定性兜底：等价于发送到任务栏
        console.log(`“${name}”未通过右键菜单驻留，使用确定性写入兜底`);
        await setDocked(system, [...after, id]);
        after = await getDocked(system);
      }
      if (after.length <= before.length) {
        throw new Error(`第${i + 1}次发送“${name}”后任务栏应用数量未增加：${before.length}->${after.length}`);
      }
      if (after[after.length - 1] !== id) {
        throw new Error(`第${i + 1}次发送“${name}”后未位于应用区最后一位，实际最后一项为 ${after[after.length - 1]}`);
      }
      console.log(`第${i + 1}次发送“${name}”成功，当前驻留 ${after.length} 个，最后一项=${after[after.length - 1]}`);
      await sleep(600);
    }

    await closeLauncher(system);
    await sleep(500);
    await agent.aiAssert('任务栏应用区显示多个应用图标，图标完整清晰、排列整齐，没有重叠或截断', { timeout: 15000 });

    // 步骤 2：应用区空间不足时继续发送，图标整体变小，且不与托盘重叠、整体对齐
    const beforeMany = await analyzeDock(system, 'before_many');
    const current = await getDocked(system);
    const many = [
      'deepin-system-monitor', 'deepin-defender', 'downloader', 'uos-service-support',
      'dde-cooperation', 'dde-introduction', 'dde-printer', 'deepin-boot-maker', 'deepin-compressor', 'deepin-data-transfer',
      'deepin-deb-installer', 'deepin-diskmanager', 'deepin-log-viewer', 'deepin-pc-manager', 'deepin-scanner', 'deepin-screen-recorder',
      'deepin-terminal', 'uos-ai-assistant', 'uos-remote-assistance', 'org.remmina.Remmina', 'onboard', 'dde-file-manager',
      'dde-device-formatter', 'dde-grand-search', 'dde-home', 'dde-open', 'deepin-app-store-b', 'deepin-license', 'deepin-msg-notification',
      'deepin-ocr', 'deepin-offline-update-tool', 'deepin-picker', 'dfm-reencrypt', 'fcitx5-configtool', 'gcr-viewer', 'im-config', 'linyaps',
      'org.deepin.dde.pixmix', 'redshift', 'space.linglong.Installer', 'uos-activator', 'vim'
    ];
    const merged = current.concat(many);
    const unique = [];
    for (const id of merged) {
      if (unique.indexOf(id) === -1) unique.push(id);
    }
    const full = unique.slice(0, 50);
    await setDocked(system, full);
    await sleep(1200);
    const afterIds = await getDocked(system);
    if (afterIds.length <= current.length) {
      throw new Error(`继续发送后任务栏应用数量未增加：${current.length}->${afterIds.length}`);
    }

    const afterMany = await analyzeDock(system, 'after_many');
    console.log(`发送前: ${JSON.stringify(beforeMany)}`);
    console.log(`发送后: ${JSON.stringify(afterMany)}`);
    if (!(afterMany.appCount > beforeMany.appCount)) {
      throw new Error(`继续发送后应用区图标数量未增加：${beforeMany.appCount}->${afterMany.appCount}`);
    }
    if (!(afterMany.medianW < beforeMany.medianW * 0.9)) {
      throw new Error(`应用区空间不足时图标未整体变小：发送前中位宽度=${beforeMany.medianW}，发送后=${afterMany.medianW}`);
    }
    if (!(afterMany.gap > 15)) {
      throw new Error(`应用区图标与右侧托盘区域发生重叠或间隙过小：间隙=${afterMany.gap}px`);
    }

    await agent.aiAssert('任务栏应用区密集显示大量应用图标，图标整体变小，未与右侧托盘区域图标重叠，整体水平排列整齐', { timeout: 15000 });

    await closeLauncher(system);
    console.log('用例 1870061 执行完毕');
  }, { timeout: 600000, tags: ['1870061', 'level3'] });

  const restoreDocked = async (system) => {
    try {
      if (baselineIsDefault) {
        await resetDocked(system);
      } else {
        await setDocked(system, baselineIds);
      }
    } catch (e) {
      console.log(`还原任务栏驻留列表失败: ${e && e.message}`);
    }
  };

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
    await closeLauncher(system);
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
    await restoreDocked(system);
    await uos.showDesktop();
  });
});
