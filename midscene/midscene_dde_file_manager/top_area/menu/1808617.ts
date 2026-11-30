// @ts-nocheck

/**
 * 用例 PMSID: 1808617
 * 用例标题: 【工作区视图插件显示隐藏】文管设置，工作区视图-默认视图
 * 生成时间: 2026-09-16
 * 用例编写人: UT005045(许琪)
 * 编写备注: 实际 UI 中"默认视图"为视图类型下拉框（图标视图/列表视图），图标大小为独立滑块，
 *          故按实际 UI 验证默认视图类型切换（原生成的图标尺寸分档步骤与 UI 不符，已修正）
 */

const caseDir = process.env.TESTCASE_DIR;

// 清理测试环境：关闭文件管理器进程，删除配置文件（恢复默认设置）
async function clearEnv(system) {
    const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    try {
        await closeFileManager(system);
        await clearEnvironment(system);
        console.log('环境清理完成');
    } catch (err) {
        console.error('清理环境失败:', err);
    }
}

// 打开设置窗口并进入工作区视图页面
async function openWorkspaceViewSettings(agent) {
    await agent.aiTap('文件管理器窗口右上角的主菜单按钮', { deepThink: true });
    await agent.aiTap('设置');
    await agent.aiWaitFor('设置界面已打开');
    await agent.aiTap("设置窗口左侧导航栏中'工作区'分组下的'视图'菜单项");
    await agent.aiWaitFor("工作区视图设置页面已显示");
}

// 在"默认视图"下拉框中选择指定视图类型，并关闭设置窗口
async function selectDefaultViewType(agent, viewType) {
    await agent.aiTap('默认视图右侧的下拉框');
    await agent.aiTap(`下拉列表中的'${viewType}'选项`);
    await agent.aiWaitFor(`默认视图当前值为'${viewType}'`);
    await agent.aiTap('设置窗口右上角的关闭按钮');
}

describe('1808617-【工作区视图插件显示隐藏】文管设置，工作区视图-默认视图', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        // 清理配置，保证"默认视图"为默认值
        await clearEnv(system);
        await uos.showDesktop();
    });


    beforeEach(async ({ device, uos, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });
    test('1808617-【工作区视图插件显示隐藏】文管设置，工作区视图-默认视图', async ({ device, agent, uos, system }) => {
        // 步骤1：打开文件管理器，进入主目录
        console.log('步骤1：打开文件管理器，进入主目录');
        await uos.openApp('文件管理器', { maximizeWindow: true });
        await agent.aiWaitFor('文件管理器界面已显示');
        await agent.aiTap('左侧边栏的主目录');
        await agent.aiWaitFor('已进入主目录');

        // 步骤2：打开设置窗口，进入工作区视图，检查"默认视图"默认值为"图标视图"
        console.log('步骤2：检查"默认视图"默认值为"图标视图"');
        await openWorkspaceViewSettings(agent);
        await agent.aiAssert("默认视图设置项当前显示的值为'图标视图'");

        // 步骤3：选择"列表视图"后，检查文管工作区的文件以列表形式显示
        console.log('步骤3：选择"列表视图"，检查文件列表显示');
        await selectDefaultViewType(agent, '列表视图');
        await agent.aiAssert('文件管理器工作区中的文件以列表形式显示，每个文件占一行');

        // 步骤4：选择"图标视图"后，检查文管工作区的文件恢复图标网格显示
        console.log('步骤4：选择"图标视图"，检查文件图标网格显示');
        await openWorkspaceViewSettings(agent);
        await selectDefaultViewType(agent, '图标视图');
        await agent.aiAssert('文件管理器工作区中的文件以图标网格形式显示');
    }, { timeout: 900000, tags: ['1808617', 'level3', 'menu', 'DITT', 'xuqi'] });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 清理环境，恢复"默认视图"默认值
        await clearEnv(system);
        await uos.showDesktop();
    });
});
