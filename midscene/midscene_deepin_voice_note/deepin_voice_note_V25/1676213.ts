/**
 * 用例 PMSID: 1676213
 * 用例标题: Ctrl+Z撤销和Ctrl+Shift+Z重做功能验证---导入/删除图片
 * 生成时间: 2026-11-18
 * 用例编写人: UT006487(王薇)
 */

// 测试图片下载后按用例编号命名，避免与其他用例的素材冲突
const CASE_ID = '1676213';
const PIC_NAME = `${CASE_ID}.png`;
// 测试图片从测试机文件服务器下载（与 1676231 用例同一张测试图，不依赖系统已有图片）
const PIC_URL = 'http://10.7.62.32/midscene-uos/midscene_dde_file_manager/resources/1676231/1%E5%8D%A1982379%E5%90%97.png';

// 语音记事本正文真值库：tiptap JSON 中的 image 节点即编辑区图片
const NOTE_DB = '$HOME/.local/share/deepin/deepin-voice-note/deepin-voice-note1.0.db';
const IMAGE_TOKEN = '"type":"image"';

async function readLatestNoteMeta(system) {
  const res = await system.exec(`sqlite3 "${NOTE_DB}" "select meta_data from vnote_items_tbl order by note_id desc limit 1;"`);
  return (((res && res.stdout) || '') + '');
}

async function waitDb(system, predicate, desc, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  let meta = '';
  while (Date.now() < deadline) {
    meta = await readLatestNoteMeta(system);
    if (predicate(meta)) {
      return meta;
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error(`等待正文真值超时：${desc}；当前 meta_data=${meta.slice(0, 300)}`);
}

// 通过工具栏插入图片（前置条件：编辑区需要出现图片）
async function insertPicture(agent) {
  // 插入后校验结果，失败自动重试，避免对话框偶发不响应导致后续断言误判
  for (let i = 0; i < 2; i++) {
    await agent.aiTap('顶部工具栏最右侧的插入图片按钮', { deepThink: true });
    await agent.aiWaitFor('弹出选择图片文件的对话框');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiTap('图片选择对话框左侧的“桌面”');
    await new Promise(resolve => setTimeout(resolve, 2500));
    await agent.aiTap(`名称为 ${PIC_NAME} 的图片文件`);
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiTap('图片选择对话框右下角的“打开”按钮');
    await new Promise(resolve => setTimeout(resolve, 4000));
    const inserted = await agent.aiBoolean('正文编辑区中显示了一张红色渐变的矩形图片');
    if (inserted) {
      return;
    }
    console.log(`第 ${i + 1} 次插入图片未成功，重试`);
    await agent.aiTap('正文编辑区的空白区域');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error(`插入图片失败：正文编辑区未出现 ${PIC_NAME}`);
}

describe('1676213-Ctrl+Z撤销和Ctrl+Shift+Z重做功能验证---导入/删除图片', () => {
  let picPath = '';

  // 前置1：清理环境（残留进程、应用数据、本用例上次遗留的图片）并下载测试图片
  beforeAll(async ({ system }) => {
    console.log('1. beforeAll: 清理环境并下载测试图片');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await system.exec('kill -TERM $(pidof dde-file-manager) 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await system.exec(`rm -f ~/Desktop/${CASE_ID}*.png`);

    // 从文件服务器下载测试图片，按用例编号命名后放到桌面
    const who = await system.exec('whoami');
    const user = (((who && who.stdout) || '') + '').trim() || 'uos';
    picPath = `/home/${user}/Desktop/${PIC_NAME}`;
    await system.exec(`curl -s -f -o '${picPath}' '${PIC_URL}'`);
    await new Promise(resolve => setTimeout(resolve, 1000));
    const check = await system.exec(`ls -l '${picPath}'`);
    if (!(((check && check.stdout) || '') + '').includes(PIC_NAME)) {
      throw new Error(`测试图片下载失败: ${PIC_URL}`);
    }
    console.log(`测试图片: ${picPath}`);
  });

  // 前置2：打开语音记事本并全屏
  beforeEach(async ({ uos }) => {
    console.log('2. beforeEach: 打开语音记事本');
    await uos.openApp('语音记事本');
    await new Promise(resolve => setTimeout(resolve, 4000));
    await uos.maximizeWindow();
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  test('1676213-Ctrl+Z撤销和Ctrl+Shift+Z重做功能验证---导入/删除图片', async ({ agent, device, system }) => {
    // 前置：新建记事本
    console.log('前置: 新建记事本');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');

    // 步骤1: 导入图片
    console.log('步骤1: 导入图片');
    await insertPicture(agent);
    await waitDb(system, meta => meta.includes(IMAGE_TOKEN), '导入后正文包含 image 节点');
    await agent.aiAssert('正文编辑区中显示了一张红色渐变的矩形图片');
    console.log('步骤1 断言通过: 图片已导入');

    // 步骤2: 按 Ctrl+Z -- 预期撤销导入图片
    console.log('步骤2: 按 Ctrl+Z 撤销导入');
    await agent.aiTap('正文编辑区中图片下方的空白区域');
    await new Promise(resolve => setTimeout(resolve, 800));
    await device.pressKey('ctrl+z');
    await waitDb(system, meta => !meta.includes(IMAGE_TOKEN), '撤销后正文不再包含 image 节点');
    await agent.aiAssert('正文编辑区中不再显示该图片');
    console.log('步骤2 断言通过: 导入图片已被撤销');

    // 步骤3: 按 Ctrl+Shift+Z -- 预期恢复图片
    console.log('步骤3: 按 Ctrl+Shift+Z 重做');
    await device.pressKey('ctrl+shift+z');
    await waitDb(system, meta => meta.includes(IMAGE_TOKEN), '重做后正文重新包含 image 节点');
    await agent.aiAssert('正文编辑区中重新显示该图片');
    console.log('步骤3 断言通过: 图片已恢复');

    // 步骤4: 删除图片
    console.log('步骤4: 右键图片选择删除');
    await agent.aiTap('正文编辑区中的图片');
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiRightClick('正文编辑区中的图片');
    await agent.aiWaitFor('右键菜单');
    await agent.aiTap('右键菜单中的删除选项');
    await new Promise(resolve => setTimeout(resolve, 2000));
    const confirm = await agent.aiBoolean('弹出了确认删除的提示框');
    if (confirm) {
      await agent.aiTap('确认删除提示框中的确定按钮');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    await waitDb(system, meta => !meta.includes(IMAGE_TOKEN), '删除后正文不再包含 image 节点');
    await agent.aiAssert('正文编辑区中不再显示该图片');
    console.log('步骤4 断言通过: 图片已删除');

    // 步骤5: 按 Ctrl+Z -- 预期撤销删除
    console.log('步骤5: 按 Ctrl+Z 撤销删除');
    await device.pressKey('ctrl+z');
    await waitDb(system, meta => meta.includes(IMAGE_TOKEN), '撤销删除后正文重新包含 image 节点');
    await agent.aiAssert('正文编辑区中重新显示该图片');
    console.log('步骤5 断言通过: 删除操作已被撤销');

    // 步骤6: 按 Ctrl+Shift+Z -- 预期重做删除
    console.log('步骤6: 按 Ctrl+Shift+Z 重做删除');
    await device.pressKey('ctrl+shift+z');
    await waitDb(system, meta => !meta.includes(IMAGE_TOKEN), '重做删除后正文不再包含 image 节点');
    await agent.aiAssert('正文编辑区中不再显示该图片');
    console.log('步骤6 断言通过: 删除操作已重做');
  }, { timeout: 1200000, tags: ['1676213', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

  // 后置1：关闭应用并清空应用数据
  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 关闭应用并清理数据');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await system.exec('kill -TERM $(pidof dde-file-manager) 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await device.releaseAllKeys();
  });

  // 后置2：删除本用例生成的图片并回到桌面
  afterAll(async ({ system, uos }) => {
    console.log('5. afterAll: 删除测试图片');
    await system.exec(`rm -f '${picPath}' ~/Desktop/${CASE_ID}*.png`);
    const left = await system.exec(`ls ~/Desktop/${CASE_ID}*.png 2>/dev/null`);
    console.log(`残留检查: ${(((left && left.stdout) || '') + '').trim() || '无'}`);
    await uos.showDesktop();
  });
});
