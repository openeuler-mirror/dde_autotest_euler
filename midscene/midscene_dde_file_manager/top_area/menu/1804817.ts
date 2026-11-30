/**
 * 用例 PMSID: 1804817
 * 用例标题: 扩展名隐藏-取消勾选"显示文件扩展名"后，检查保险箱目录文件名是否隐藏
 * 生成时间: 2026-09-16
 * 用例编写人: UT005045(许琪)
 */

const caseDir = process.env.TESTCASE_DIR;

describe('1804817-扩展名隐藏-保险箱目录文件名', () => {
    beforeAll(async ({ device, uos, agent, system, env }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        await uos.showDesktop();
    });

    beforeEach(async ({ device, agent, system, env }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1804817-扩展名隐藏-保险箱目录文件名', async ({ uos, env, device, agent, system }) => {
        // 前置条件1：保险箱已开启（清理残留保险箱并创建透明加密保险箱）
        console.log('前置条件1: 清理残留保险箱并创建透明加密保险箱');
        const { createNoPasswordVault, rmVault } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await rmVault(system);
        await createNoPasswordVault(uos, env, agent, device, system);
        console.log('✅ 保险箱已创建并解锁');

        // 前置条件2：保险箱目录存在 MIME 类型文件
        console.log('前置条件2: 在保险箱目录创建 MIME 类型测试文件');
        const userName = process.env.TEST_USERNAME;
        await system.exec(`touch /home/${userName}/.config/Vault/vault_unlocked/1804817.txt`);
        await system.exec(`touch /home/${userName}/.config/Vault/vault_unlocked/1804817.jpg`);
        await system.exec(`touch /home/${userName}/.config/Vault/vault_unlocked/1804817.docx`);
        console.log('✅ 已创建 1804817.txt / 1804817.jpg / 1804817.docx 测试文件');

        // 前置条件3：文管设置取消勾选"显示文件扩展名"
        console.log('前置条件3: 文管设置取消勾选显示文件扩展名');
        await agent.aiTap("右上角主菜单", { deepThink: true });
        await agent.aiTap("下拉菜单中的设置", { deepThink: true });
        await agent.aiTap('文件和目录');
        // 检查显示文件扩展名是否已勾选，已勾选则点击取消
        const isChecked = await agent.aiBoolean('显示文件扩展名选项前面的勾选框已勾选');
        if (isChecked) {
            await agent.aiTap('显示文件扩展名');
            await agent.aiAssert('显示文件扩展名选项前面的勾选框未勾选');
            console.log('✅ 已取消勾选显示文件扩展名');
        } else {
            console.log('显示文件扩展名默认未勾选，无需操作');
        }
        await device.pressKey('esc');

        // 步骤1：打开文管-进入保险箱目录，检查文件名是否隐藏扩展名
        console.log('步骤1: 进入保险箱目录，检查文件名是否隐藏扩展名');
        await agent.aiTap("文件管理器侧边栏的保险项");
        await agent.aiAssert("保险箱目录中文件名显示为1804817，文件名末尾没有显示txt、jpg、docx扩展名");
        console.log('✅ 保险箱目录文件扩展名已隐藏');
        console.log('✅ 1804817用例测试完成');

    }, { timeout: 1800000, tags: ['1804817', 'level2', 'top_area', 'menu', 'DITT', 'xuqi'] });

    afterEach(async ({ device, agent, uos }) => {
        console.log('4. afterEach: 每个测试后的清理');
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 清理保险箱目录中的测试文件
        const userName = process.env.TEST_USERNAME;
        await system.exec(`rm -rf /home/${userName}/.config/Vault/vault_unlocked/1804817*`);
        // 删除保险箱
        const { rmVault, clearEnvironment, closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await rmVault(system);
        // 还原文管配置到默认值（恢复显示文件扩展名勾选状态）
        await clearEnvironment(system);
        // 清理文管进程
        await closeFileManager(system);
    });
});
