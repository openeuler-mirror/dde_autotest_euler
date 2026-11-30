/**
 * 用例 PMSID: 1883947
 * 用例标题: 【搜索专项优化-v1.1】文管搜索结果支持图标/列表视图显示
 * 生成时间: 2026-09-10 13:50:28
 * 用例编写人: UT002411（胡戬）
 */

const resourceUrl = 'http://10.7.62.32/midscene-uos/midscene_dde_file_manager/resources/1883947.zip';
// 测试文件需要放置的目录：主目录、桌面、视频、音乐、图片、文档、下载
const targetDirs = ['~', '~/Desktop', '~/Videos', '~/Music', '~/Pictures', '~/Documents', '~/Downloads'];

async function clearEnv(system) {
  try {
    await system.exec(`rm -rf ~/.config/deepin/dde-file-manager/*.json`);
    await system.exec(`rm -f ~/.config/deepin/dde-file-manager.json`);
    await system.exec('pkill -f dde-file-manager || true');
    // 删除各目录下的测试文件
    for (const dir of targetDirs) {
      await system.exec(`rm -rf ${dir}/搜索专项`);
    }
    await system.exec(`rm -f /tmp/1883947.zip`);
    console.log('文件管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1883947-【搜索专项优化-v1.1】文管搜索结果支持图标/列表视图显示', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件1：下载测试文件
    await system.exec(`wget -q -O /tmp/1883947.zip ${resourceUrl}`, 60000);
    // 前置条件2：将下载的文件分别解压放到主目录、桌面、视频、音乐、图片、文档、下载目录
    for (const dir of targetDirs) {
      await system.exec(`mkdir -p ${dir} && unzip -o /tmp/1883947.zip -d ${dir}`);
    }
    console.log('测试文件已解压到各目标目录');
    // 前置条件3：开启"全文搜索"
    await system.exec(`dde-dconfig --set -a org.deepin.dde.file-manager -r org.deepin.dde.file-manager.search -k enableFullTextSearch -v true`);
  });

  test('1883947-文管搜索结果支持图标/列表视图显示', async ({ device, agent, uos, system }) => {
    // 步骤1：点击桌面上的计算机图标，在右上角搜索框中输入：搜索专项测试
    console.log('步骤1: 点击桌面上的计算机图标，在右上角搜索框中输入：搜索专项测试');
    await agent.aiDoubleClick("桌面上计算机图标");
    await agent.aiWaitFor("文件管理器窗口已打开并显示计算机界面");

    await agent.aiTap("右上角有放大镜的搜索输入框");
    await device.typeText("搜索专项测试");
    await device.pressKey("Enter");
    await agent.aiWaitFor("搜索完成，显示搜索结果列表", { timeout: 30000, deepThink: true });
    // 断言1：能搜索出主目录、桌面、视频、音乐、图片、文档、下载目录下的文档，关键词高亮
    await agent.aiAssert("搜索结果中能搜索出多个目录下的文档");
    await agent.aiAssert("搜索结果中的关键词'搜索专项测试'字体为蓝色");
    console.log('断言1: 能搜索出各目录下的文档，关键词高亮');

    // 步骤2：选中搜索结果列表中的第一个和第二个文件
    console.log('步骤2: 选中搜索结果列表中的第一个和第二个文件');
    await agent.aiTap("搜索结果列表中的第一个文件", { deepThink: true });
    await device.keyDown("Ctrl");
    await agent.aiTap("搜索结果列表中的第二个文件", { deepThink: true });
    await device.keyUp("Ctrl");
    // 断言2：第一个和第二个文件为蓝色背景的选中状态
    await agent.aiAssert("搜索结果列表中的第一个和第二个文件均为蓝色背景的选中状态");
    console.log('断言2: 第一个和第二个文件为蓝色背景的选中状态');

    // 步骤3：点击切换为图标视图
    console.log('步骤3: 点击切换为图标视图');
    await agent.aiTap("文件管理器顶部的图标视图按钮", { deepThink: true });
    await agent.aiWaitFor("搜索结果以图标视图显示", { timeout: 10000, deepThink: true });
    // 断言3：正确显示搜索结果，关键词始终高亮显示，检查选中的文件依然处于选中状态
    await agent.aiAssert("图标视图下正确显示搜索结果，关键词字体显示蓝色");
    await agent.aiAssert("图标视图下之前选中的两个文件依然处于蓝色背景的选中状态");
    console.log('断言3: 图标视图下搜索结果正确显示，关键词高亮，选中状态保持');

    // 步骤4：检查是否有树形视图按钮
    console.log('步骤4: 检查树形视图按钮是否生效');
    await agent.aiTap("文件管理器顶部的树形视图按钮（图标视图按钮右侧第二个按钮）", { deepThink: true });
    // 断言4：没有树形视图按钮
    await agent.aiAssert("依然显示为图标视图");
    console.log('断言4: 树形视图按钮正确置灰不生效');

  }, { timeout: 600000, tags: ['1883947', 'level3', 'search_optimization', 'hujian'] });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('2. afterAll: 清理测试套件');
    // 删除测试文件
    for (const dir of targetDirs) {
      await system.exec(`rm -rf ${dir}/搜索专项`);
    }
    await system.exec(`rm -f /tmp/1883947.zip`);
    await clearEnv(system);
    await uos.showDesktop();
  });
});
