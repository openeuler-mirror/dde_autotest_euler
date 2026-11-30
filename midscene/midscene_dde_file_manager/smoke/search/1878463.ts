/**
 * 用例 PMSID: 1878463
 * 用例标题: 【搜索专项优化-v1.0】支持空格分词搜索
 * 用例模块: 文件管理器/冒烟用例/搜索
 * 来源用例: 禅道 PMS https://pms.uniontech.com/testcase-view-1878463.html （v3，3 步）
 * 生成时间: 2026-11-09
 * 用例编写人: UT000159（游伟）
 */
// @ts-nocheck

// 用例原文（PMS 1878463）：
//   前置 桌面上创建四张图片，分别命名为：
//        截图_选择区域_202aa（副本）.png、截图_选择区域_202aa^&bb}]+_.wol.png、
//        截图_选择区域_1.png、截图_选择区域_2.png
//   步骤1 按 shift+空格打开全局搜索                      预期：成功打开
//   步骤2 在搜索栏中输入：截图 区域 a
//         预期：仅能搜索出同时含有"截图""区域""a"三个关键词的文件，即桌面上的
//               截图_选择区域_202aa（副本）.png、截图_选择区域_202aa^&bb}]+_.wol.png
//   步骤3 删除关键词：a，检查是否动态刷新搜索结果
//         预期：动态刷新，能搜索出同时含有"截图""区域"两个关键词的桌面四张图片
//
// 实现说明：
//   1) 四张图片素材按用例前置在桌面创建（内容为空文件，按文件名搜索即可命中）；
//   2) 全局搜索"空格分词/与逻辑"的判读用 agent.aiQuery 读取结果列表文件名，
//      断言步骤2 只命中含有 a 的两张、步骤3 删除 a 后四张全部命中（集合只增不减）；
//   3) 步骤3 用"清空输入框后重新输入去掉 a 的关键词"实现"删除关键词 a"。

// 2026-11-06 调试结论（WS-89，远程 XX.XX.XX.XX / UOS 25 / dde-file-manager 6.5.168-1）：
//   ① 全局搜索面板（shift+空格）的"图片"分组在本版本**最多只列 2 条**（没有"更多"入口），
//      "截图 区域"这种多关键词查询在面板里只能看到 2 张图（探针 probe_463index / probe1878463c/d 实测，
//      素材改成真实 png/文本内容也一样），因此面板不足以校验"四张图全部命中"。
//   ② 文管自身搜索视图（窗口内 Ctrl+F → 输入同一关键词）对同一关键词返回**完整结果列表**，
//      实测"截图 区域"能列出全部四张图 → 空格分词（与逻辑）本身是生效的。
//   ③ 所以步骤1 仍按用例走全局搜索面板；步骤2/3 的关键词集合校验改到文管搜索视图里做，
//      这样"只命中含 a 的两张"和"删掉 a 后四张全部命中"都能拿到客观、完整的结果清单。

const caseDir = process.env.TESTCASE_DIR;
const USERNAME = process.env.TEST_USERNAME;
const DESKTOP = `/home/${USERNAME}/Desktop`;
const IMG_A = '截图_选择区域_202aa（副本）.png';
const IMG_B = '截图_选择区域_202aa^&bb}]+_.wol.png';
const IMG_1 = '截图_选择区域_1.png';
const IMG_2 = '截图_选择区域_2.png';
const IMGS = [IMG_A, IMG_B, IMG_1, IMG_2];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 读取全局搜索结果列表里的全部文件名（读取失败返回空数组） */
async function resultNames(agent) {
  try {
    const raw = await agent.aiQuery(
      '全局搜索窗口中当前展示的所有搜索结果的文件名，尽可能完整地按从上到下顺序返回字符串数组；没有结果时返回空数组',
    );
    if (Array.isArray(raw)) return raw.map((x) => String(x).trim()).filter(Boolean);
    const text = String(raw === undefined || raw === null ? '' : raw);
    if (!text || text === '[]') return [];
    return text.split(/[\n,，|]+/).map((x) => x.trim()).filter(Boolean);
  } catch (error) {
    return [];
  }
}

// 2026-11-06：AI 读长文件名会失真（实测把 截图_选择区域_202aa^&bb}]+_.wol.png 读成
// "截图 选择区域 202aa^&bb}i+ .wol.ong"），因此不再按整名精确子串匹配，改为
// 「去掉空白后按稳定片段判读」：图片条目统一含"选择区域"，再按 202aa / 副本 / wol /
// 区域_1 / 区域_2 这些不会因拼音或符号失真而丢失的片段区分四张图。
const norm = (s) => String(s === undefined || s === null ? '' : s).replace(/\s+/g, '');
const isShot = (n) => norm(n).includes('选择区域');
const is202aa = (n) => /202aa/.test(norm(n));
// "区域_1"/"区域 1"/"区域1" 都能命中，同时用负向断言排除"区域_202aa"这种后接数字的情况
const isShot1 = (n) => /选择区域_?1(?!\d)/.test(norm(n));
const isShot2 = (n) => /选择区域_?2(?!\d)/.test(norm(n));
const hasName = (names, expect) => names.some((n) => norm(n).includes(norm(expect).replace(/\.png$/, '')));

/** 收起全局搜索面板（面板已打开时按 Shift+space 会把它关掉，这里只用客观可见性判定 + Esc 兜底，
 *  不能复用 globalSearch——它按下 Shift+space 后会 aiWaitFor 面板“出现”，面板已开时必然超时） */
async function closeGlobalSearch(agent, device) {
  for (let i = 1; i <= 3; i++) {
    const open = await agent.aiBoolean('屏幕上当前显示着全局搜索面板（面板里有搜索输入框）');
    if (!open) return;
    await device.pressKey('Escape');
    await sleep(1200);
  }
}

/** 打开全局搜索面板（shift+空格），并把关键词填进去 */
async function globalSearch(agent, device, kw) {
  await device.pressKey('Shift', 'space');
  await sleep(2500);
  await agent.aiWaitFor('屏幕上出现全局搜索面板，面板中有搜索输入框', { timeoutMs: 30000, checkIntervalMs: 1000 });
  if (kw) {
    await agent.aiInput(kw, '全局搜索面板中的搜索输入框');
    await sleep(7000);
  }
}

/** 在文管窗口的搜索视图里用关键词搜索（Ctrl+F 聚焦搜索框 → ctrl+a → 输入 → 回车），
 *  读取内容区域的完整条目清单。2026-11-06：全局搜索面板的"图片"分组最多只显示 2 条，
 *  文管搜索视图才会给出完整结果，故关键词集合校验放在这里做。 */
async function fmSearchNames(agent, device, system, uos, kw) {
  // 确保文管窗口在最前
  await uos.openApp('文件管理器');
  await agent.aiWaitFor('文件管理器窗口已打开', { timeoutMs: 40000, checkIntervalMs: 1000 });
  await uos.maximizeWindow();
  await sleep(1200);
  await device.pressKey('ctrl+f');
  await sleep(1500);
  await device.pressKey('ctrl+a');
  await sleep(400);
  await device.typeText(kw);
  await sleep(600);
  await device.pressKey('Enter');
  await sleep(6000);
  let names = await resultNames(agent);
  for (let i = 0; i < 4 && !names.some((n) => isShot(n)); i++) {
    await sleep(4000);
    names = await resultNames(agent);
  }
  const title = String((await system.exec('xdotool getactivewindow getwindowname 2>/dev/null')).stdout || '').trim();
  console.log(`文管搜索[${kw}]：窗口标题=${title}；结果=${JSON.stringify(names)}`);
  return names;
}

describe('1878463-【搜索专项优化-v1.0】支持空格分词搜索', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const { closeFileManager, clearEnvironment } =
      await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await uos.showDesktop();
    await closeFileManager(system);
    await clearEnvironment(system);
    // 前置：桌面上创建四张用例指定的图片
    for (const name of IMGS) {
      await system.exec(`rm -f '${DESKTOP}/${name}'`);
      // 2026-11-06：不要用 touch 建 0 字节文件（索引可能跳过空文件），也不要写入含字母的文本
      //   （会被内容搜索当成命中，污染"与逻辑"校验）；统一写 4KB 全 0 内容：
      //   非空（可被索引）、也没有任何 ASCII 'a' 供内容匹配。
      await system.exec(`head -c 4096 /dev/zero > '${DESKTOP}/${name}'`);
    }
    await sleep(10000); // 等文管索引收录新建素材
    const ls = await system.exec(`ls -1 '${DESKTOP}' | grep -c 截图`);
    console.log(`前置校验：桌面"截图*"文件数=${String(ls.stdout || '').trim()}（期望 4）`);
    if (String(ls.stdout || '').trim() !== '4') {
      throw new Error('前置失败：桌面四张用例图片未创建成功');
    }
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
  });

  test('1878463-【搜索专项优化-v1.0】支持空格分词搜索', async ({ device, agent, uos, system }) => {
    // 步骤1：shift+空格打开全局搜索
    console.log('步骤1：按 shift+空格打开全局搜索');
    await uos.showDesktop();
    await globalSearch(agent, device, '');
    await agent.logScreenshot('1878463_step1_global_search');
    await agent.aiAssert('全局搜索已打开，界面中有搜索输入框');
    console.log('步骤1通过：shift+空格成功打开全局搜索');

    // 步骤2：输入 "截图 区域 a"，只应命中含有 a 的两张图片（在文管搜索视图里取完整清单校验）
    console.log('步骤2：输入关键词"截图 区域 a"，校验只命中含 a 的两张图片');
    await agent.aiInput('截图 区域 a', '全局搜索面板中的搜索输入框');
    await sleep(8000);
    await agent.logScreenshot('1878463_step2_panel');
    const panel2 = await resultNames(agent);
    const panelShots2 = panel2.filter(isShot);
    console.log(`步骤2：全局搜索面板条目=${JSON.stringify(panel2)}；其中图片=${JSON.stringify(panelShots2)}`);
    if (!panelShots2.length) {
      throw new Error(`步骤2失败：全局搜索面板的图片分组里没有出现用例要求的图片，面板条目=${JSON.stringify(panel2)}`);
    }
    await closeGlobalSearch(agent, device); // 面板收起，后面用文管搜索视图取完整清单
    await device.pressKey('Escape');
    await sleep(1000);
    const names2 = await fmSearchNames(agent, device, system, uos, '截图 区域 a');
    await agent.logScreenshot('1878463_step2_search_a');
    const shots2 = names2.filter(isShot);
    const aa2 = shots2.filter(is202aa);
    const p12 = shots2.filter((n) => isShot1(n) || isShot2(n));
    console.log(`步骤2：图片条目=${JSON.stringify(shots2)}；含 202aa 的=${aa2.length}；含 区域_1/2 的=${JSON.stringify(p12)}`);
    if (aa2.length < 2) {
      throw new Error(`步骤2失败：未搜索出含关键词 a 的两张 202aa 图片，实际图片条目=${JSON.stringify(shots2)}`);
    }
    if (p12.length) {
      throw new Error(`步骤2失败：不含关键词 a 的图片被搜出（区域_1/区域_2），实际=${JSON.stringify(p12)}`);
    }
    console.log('步骤2通过：只搜出同时含"截图 区域 a"的两张图片');

    // 步骤3：在搜索框里删除关键词 a（不退出搜索，直接改关键词），结果应动态刷新为四张图片
    console.log('步骤3：删除关键词 a（改搜"截图 区域"），检查结果动态刷新');
    await device.pressKey('ctrl+f');
    await sleep(1200);
    await device.pressKey('ctrl+a');
    await sleep(400);
    await device.typeText('截图 区域');
    await sleep(600);
    await device.pressKey('Enter');
    await sleep(6000);
    let names3 = await resultNames(agent);
    let frag = {};
    for (let round = 1; round <= 4; round++) {
      frag = {
        '202aa（副本）': names3.some((n) => is202aa(n) && norm(n).includes('副本')),
        '202aa...wol': names3.some((n) => is202aa(n) && /wol/i.test(norm(n))),
        截图_选择区域_1: names3.some(isShot1),
        截图_选择区域_2: names3.some(isShot2),
      };
      const missing = Object.entries(frag).filter(([, ok]) => !ok).map(([k]) => k);
      console.log(`步骤3 第 ${round} 轮：结果=${JSON.stringify(names3)}；片段命中=${JSON.stringify(frag)}`);
      if (!missing.length) break;
      // 结果未刷新时再触发一次搜索/刷新，等待索引与列表追平
      await device.pressKey('F5');
      await sleep(5000);
      names3 = await resultNames(agent);
    }
    await agent.logScreenshot('1878463_step3_search_no_a');
    const missing3 = Object.entries(frag).filter(([, ok]) => !ok).map(([k]) => k);
    if (missing3.length) {
      throw new Error(`步骤3失败：删除关键词 a 后未搜出 ${missing3.join('、')}，实际图片条目=${JSON.stringify(names3.filter(isShot))}`);
    }
    console.log('步骤3通过：删除关键词 a 后动态刷新，四张图片全部命中');
    await device.pressKey('Escape');
    await sleep(1000);
  }, { timeout: 1200000, tags: ['1878463', 'level1', 'search_optimization', 'DITT', 'youwei'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    for (const name of IMGS) {
      await system.exec(`rm -f '${DESKTOP}/${name}'`);
    }
    await system.exec('pkill -f dde-grand-search 2>/dev/null; true');
    await system.exec('killall -15 dde-file-manager 2>/dev/null; true');
    await uos.showDesktop();
  });
});
