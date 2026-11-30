/**
 * 用例 PMSID: 1809199
 * 用例标题: 透明加解密 - 【加密方式】选择"透明加密"，创建成功自动生成密码
 * 生成时间: 2026-11-14
 * 用例编写人：UT000686(李双双)
 */
// @ts-nocheck
require("dotenv/config");

const fs = require('fs');
const { execSync } = require('child_process');

const COMMON_SUFFIX = 'midscene_dde_file_manager/common/common.ts';

const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
const TEST_HOME = `/home/${TEST_USER}`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

describe('1809199-透明加解密-【加密方式】选择"透明加密"，创建成功自动生成密码', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();

    // 前置条件2：确保 keyring 工具已安装
    const toolCheck = await system.exec('command -v secret-tool >/dev/null 2>&1');
    if (!toolCheck?.success) {
      await system.exec('echo "Aa123" | sudo -S apt install -y libsecret-tools 2>&1 | tail -5', 120000);
    }

    // 前置条件残留清理：先清 keyring 密码、再删 Vault 目录和 recoveryKey.key，避免二次跑测时冲突
    await system.exec(`secret-tool clear user ${TEST_USER} domain uos.cryfs 2>/dev/null || true`, 3000);
    await system.exec(`rm -rf '${TEST_HOME}/.config/Vault' '${TEST_HOME}/recoveryKey.key'`, 5000);
    const { closeFileManager } = await import(`${findCommonDir()}${COMMON_SUFFIX}`);
    await closeFileManager(system);
  });

  beforeEach(async ({ device, uos, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.exec('killall dde-file-manager 2>/dev/null; true', 3000);
    await uos.showDesktop();
  });

  test('1809199-透明加解密-【加密方式】选择"透明加密"，创建成功自动生成密码', async ({ device, uos, agent, system }) => {
    const { createNoPasswordVault } = await import(`${findCommonDir()}${COMMON_SUFFIX}`);

    console.log('步骤1：创建透明加密保险箱');
    await createNoPasswordVault(uos, undefined, agent, device, system);
    console.log('保险箱创建成功，准备检查 keyring 中的自动生成密码');

    console.log('步骤2：检查 keyring 中是否存在自动生成的密码');
    const lookupRes = await system.exec(`secret-tool lookup user ${TEST_USER} domain uos.cryfs 2>/dev/null`, 10000);
    const secretOutput = String(lookupRes?.stdout || '').trim();
    console.log(`secret-tool lookup 输出（长度=${secretOutput.length}）`);

    // keyring 密码是通过 CLI 写入/读取的，UI 上无可见提示，因此使用 CLI 断言而非 aiAssert 视觉断言
    if (!lookupRes?.success || secretOutput.length === 0) {
      throw new Error(
        `Keyring 中未找到自动生成的密码（secret-tool lookup user ${TEST_USER} domain uos.cryfs 返回空）`
      );
    }
    console.log('✅ 断言通过：创建成功时已自动为用户生成密码并交由 Keyring 保存');

    console.log('===1809199-透明加解密-【加密方式】选择"透明加密"，创建成功自动生成密码，执行成功===');
  }, { timeout: 600000, tags: ['1809199', 'level2', 'smoke', 'vault', 'DITT', 'lishuangshuang'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    // 先尝试 UI 删除保险箱，再清理 recoveryKey.key；最后清 keyring 密码，避免残留影响下轮
    try {
      await agent.aiRightClick('保险箱图标', { deepThink: true });
      await agent.aiTap('删除保险箱选项', { deepThink: true });
      await agent.aiWaitFor('出现删除保险箱的确认弹窗', { timeoutMs: 5000 });
      await agent.aiTap('删除按钮');
      await agent.aiTap('确定按钮');
      await sleep(1500);
    } catch (e) {
      console.log(`UI 删除保险箱失败，改走 CLI: ${String(e?.message || e).split('\n')[0]}`);
    }
    await system.exec('fusermount -u "$HOME/.config/Vault/vault_unlocked" 2>/dev/null || true', 3000);
    await system.exec(`rm -rf '${TEST_HOME}/.config/Vault' '${TEST_HOME}/recoveryKey.key'`, 5000);
    await system.exec(`secret-tool clear user ${TEST_USER} domain uos.cryfs 2>/dev/null || true`, 3000);
    await system.exec('killall dde-file-manager 2>/dev/null; true', 3000);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('killall dde-file-manager 2>/dev/null; true', 3000);
    await system.exec(`secret-tool clear user ${TEST_USER} domain uos.cryfs 2>/dev/null || true`, 3000);
    await system.exec(`rm -rf '${TEST_HOME}/.config/Vault' '${TEST_HOME}/recoveryKey.key'`, 5000);
    await uos.showDesktop();
  });
});
