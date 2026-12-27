import { SystemSetting } from '../models/index.js';
import { DEFAULT_SETTINGS } from '../config/constants.js';

export async function getSettings() {
  const docs = await SystemSetting.find().lean();
  const settings = structuredClone(DEFAULT_SETTINGS);
  for (const doc of docs) {
    if (settings[doc.group] && typeof settings[doc.group] === 'object') {
      settings[doc.group] = { ...settings[doc.group], ...doc.value };
    }
  }
  return settings;
}

export async function getSettingGroup(group) {
  const settings = await getSettings();
  return settings[group];
}

export async function updateSettingGroup(group, value) {
  await SystemSetting.findOneAndUpdate(
    { key: `${group}.config` },
    { key: `${group}.config`, group, value, description: `${group} configuration` },
    { upsert: true, new: true, runValidators: true }
  );
  return getSettingGroup(group);
}

export async function seedDefaultSettings() {
  for (const [group, value] of Object.entries(DEFAULT_SETTINGS)) {
    const exists = await SystemSetting.exists({ key: `${group}.config` });
    if (!exists) {
      await SystemSetting.create({
        key: `${group}.config`,
        group,
        value,
        description: `Default ${group} configuration`,
      });
    }
  }
}
