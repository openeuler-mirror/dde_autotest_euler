/**
 * 用例 PMSID: 1813043
 * 用例标题: smb连接服务器地址优化 - 帮助文档更新
 * 生成时间: 2026-11-14
 * 用例编写人：UT000686(李双双)
 */
// @ts-nocheck
require('dotenv/config');

const fs = require('fs');

const COMMON_SUFFIX = 'midscene_dde_file_manager/common/common.ts';
// 帮助文档中需要校验的 Samba 选项文案
const HELP_ANCHOR_TEXT = '合并显示Samba共享目录入口';

let closeAllWindows = null;

// TESTCASE_DIR 在本机配置为不存在的 apps 目录，这里按目录逐级回退，保证公共方法能正确加载
function findCommonDir() {
  const candidates = [
    process.env.TESTCASE_DIR,
    process.env.TESTCASE_DIR ? process.env.TESTCASE_DIR.replace(/apps\/?$/, '') : null,
    `${process.cwd()}/`,
  ].filter(Boolean);

  for (const dir of candidates) {
    const base = dir.endsWith('/') ? dir : `${dir}/`;
    if (fs.existsSync(`${base}${COMMON_SUFFIX}`)) {
      return base;
    }
  }
  throw new Error(`无法定位公共方法文件: ${COMMON_SUFFIX}`);
}

// 关闭文件管理器与帮助文档，命令不存在或进程未运行时忽略错误
async function closeApps(system) {
  console.log('关闭文件管理器与帮助文档');
  await system.exec('killall -15 dde-file-manager >/dev/null 2>&1 || true');
  await system.exec('ll-cli kill org.deepin.manual >/dev/null 2>&1 || true');
  await system.exec('pkill -f deepin-manual >/dev/null 2>&1 || true');
}

// 在内容区域向下滚动，直到目标文案可见
async function scrollUntilTextVisible(agent, text, maxRounds = 3) {
  for (let i = 0; i < maxRounds; i++) {
    if (await agent.aiBoolean(`帮助文档内容区域中可见"${text}"文案`)) {
      return true;
    }
    await agent.aiScroll('帮助文档右侧内容区域', { direction: 'down', distance: 400 });
  }
  return agent.aiBoolean(`帮助文档内容区域中可见"${text}"文案`);
}

describe('1813043-smb连接服务器地址优化-帮助文档更新', () => {
  beforeAll(async ({ uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');

    console.log('准备步骤：关闭文件管理器与帮助文档');
    await closeApps(system);

    console.log('准备步骤：回到桌面');
    await uos.showDesktop();
  });

  test('1813043-smb连接服务器地址优化-帮助文档更新', async ({ device, agent, uos, system }) => {
    ({ closeAllWindows } = await import(`${findCommonDir()}${COMMON_SUFFIX}`));

    console.log('步骤1：启动文件管理器，点击右上角主菜单');
    await uos.openApp('文件管理器', 2000, 100000);
    await agent.aiWaitFor('文件管理器窗口已显示');
    await uos.maximizeWindow();
    await agent.aiTap('文件管理器右上角主菜单按钮', { deepThink: true });
    await agent.aiWaitFor('文件管理器主菜单已展开');

    console.log('步骤2：点击“帮助”，打开帮助文档');
    await agent.aiTap('主菜单中的“帮助”选项', { deepThink: true });
    await agent.aiWaitFor('帮助文档应用程序已打开', { timeoutMs: 60000 });

    console.log('步骤3：滚动左侧目录到底部，定位到“设置”章节');
    await agent.aiScroll('帮助文档左侧目录', { direction: 'down', distance: 1000 });
    await agent.aiTap('帮助文档左侧目录中的“设置”', { deepThink: true });
    await agent.aiWaitFor('帮助文档右侧内容区域显示“设置”章节');

    // 目录中若存在“高级设置”子项，直接跳转到 Samba 选项所在小节
    if (await agent.aiBoolean('帮助文档左侧目录中显示“高级设置”子项')) {
      await agent.aiTap('帮助文档左侧目录中的“高级设置”', { deepThink: true });
      await agent.aiWaitFor('帮助文档右侧内容区域显示“高级设置”章节');
    }

    console.log(`步骤4：滚动内容区域，断言存在"${HELP_ANCHOR_TEXT}"文案`);
    if (!(await scrollUntilTextVisible(agent, HELP_ANCHOR_TEXT))) {
      console.log('未滚动到目标文案，尝试通过帮助文档搜索框检索');
      await agent.aiTap('帮助文档左上角的搜索框');
      await device.typeText('Samba', true);
      await agent.aiWaitFor('帮助文档显示搜索结果列表');
      await agent.aiTap('搜索结果列表中的第一条结果');
      await agent.aiWaitFor('帮助文档右侧内容区域显示搜索结果对应内容');
      if (!(await scrollUntilTextVisible(agent, HELP_ANCHOR_TEXT, 5))) {
        throw new Error(`帮助文档中未找到"${HELP_ANCHOR_TEXT}"文案`);
      }
    }
    await agent.aiAssert(`帮助文档内容区域中存在"${HELP_ANCHOR_TEXT}"文案`);
    console.log('断言通过：帮助文档存在该 Samba 选项文案');

    console.log('步骤5：关闭帮助文档，关闭所有窗口');
    await agent.aiTap('帮助文档右上角关闭按钮', { deepThink: true });
    await agent.aiWaitFor('帮助文档窗口已关闭');
    await closeAllWindows(device, agent, system);

    console.log(`===1813043-smb连接服务器地址优化-帮助文档更新，执行成功===`);
  }, { timeout: 600000, tags: ['1813043', 'level3', 'smb', 'DITT', 'lishuangshuang'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
    // 仅关闭可能残留的帮助文档窗口，保留现场便于失败排查
    if (await agent.aiBoolean('当前存在打开的帮助文档窗口')) {
      await device.pressKey('Alt', 'F4');
    }
  });

  afterAll(async ({ uos, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await closeApps(system);
    await uos.showDesktop();
  });
});
