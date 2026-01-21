import { supabase } from '../lib/supabase';

export interface SystemSetting {
  id: string;
  setting_key: string;
  setting_value: string;
  updated_at: string;
  updated_by: string | null;
  created_at: string;
}

export const getSystemSetting = async (key: string): Promise<string | null> => {
  try {
    const { data, error } = await supabase
      .from('system_settings')
      .select('setting_value')
      .eq('setting_key', key)
      .maybeSingle();

    if (error) {
      console.error(`Error fetching system setting '${key}':`, error);
      return null;
    }

    return data?.setting_value || null;
  } catch (error) {
    console.error(`Error fetching system setting '${key}':`, error);
    return null;
  }
};

export const updateSystemSetting = async (
  key: string,
  value: string,
  userId: string
): Promise<{ success: boolean; error?: string }> => {
  try {
    if (!value || value.trim() === '') {
      return { success: false, error: 'Value cannot be empty' };
    }

    const { error } = await supabase
      .from('system_settings')
      .update({
        setting_value: value,
        updated_at: new Date().toISOString(),
        updated_by: userId,
      })
      .eq('setting_key', key);

    if (error) {
      console.error(`Error updating system setting '${key}':`, error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error: any) {
    console.error(`Error updating system setting '${key}':`, error);
    return { success: false, error: error.message || 'Unknown error occurred' };
  }
};

export const getAllSystemSettings = async (): Promise<SystemSetting[]> => {
  try {
    const { data, error } = await supabase
      .from('system_settings')
      .select('*')
      .order('setting_key');

    if (error) {
      console.error('Error fetching all system settings:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error fetching all system settings:', error);
    return [];
  }
};

export const getAppVersion = async (): Promise<string> => {
  const version = await getSystemSetting('app_version');
  return version || 'mmb-v2.0';
};
