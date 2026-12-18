/**
 * Betaflight CLI Preset Profiles (15-inch & 13-inch)
 * Resolved at startup by ?preset= query param or subdomain (bf15.* / bf13.*).
 */

export const PRESET_PROFILES = {
    bf15: {
        id: 'bf15',
        label: '15"',
        badgeText: '15" (bf15)',
            powerBadgeText: null,
        pageTitle: 'Drone Setup Station (15") — Betaflight & BLHeli_32',
        hexFile: 'bf15.hex',
        hexPath: './firmware/bf15.hex',
        script: "# version\n# Betaflight / STM32F7X2 (S7X2) 4.5.1 Dec  2 2024 / 10:06:22 (77d01ba3b) MSP API: 1.46\n# config rev: cb1d3ac\n\n# start the command batch\nbatch start\n\n# reset configuration to default settings\ndefaults nosave\n\nboard_name SPEDIXF722\nmanufacturer_id SPDX\nmcu_id 002e00285147500720303142\nsignature \n\n# name: T-System 15\n\n# resources\nresource MOTOR 5 NONE\nresource SERVO 1 A03\nresource SERIAL_TX 2 NONE\nresource SERIAL_RX 2 A02\n\n# feature\nfeature SERVO_TILT\nfeature OSD\nfeature ESC_SENSOR\n\n# serial\nserial 0 64 115200 57600 0 115200\nserial 1 0 115200 57600 0 115200\nserial 4 1024 115200 57600 0 115200\n\n# servo\nservo 0 1000 2000 1500 100 7\n\n# beeper\nbeeper -GYRO_CALIBRATED\nbeeper -RX_LOST\nbeeper -RX_LOST_LANDING\nbeeper -DISARMING\nbeeper -ARMING\nbeeper -ARMING_GPS_FIX\nbeeper -BAT_CRIT_LOW\nbeeper -BAT_LOW\nbeeper -GPS_STATUS\nbeeper -RX_SET\nbeeper -ACC_CALIBRATION\nbeeper -ACC_CALIBRATION_FAIL\nbeeper -READY_BEEP\nbeeper -DISARM_REPEAT\nbeeper -ARMED\nbeeper -SYSTEM_INIT\nbeeper -ON_USB\nbeeper -BLACKBOX_ERASE\nbeeper -CRASH_FLIP\nbeeper -CAM_CONNECTION_OPEN\nbeeper -CAM_CONNECTION_CLOSE\nbeeper -RC_SMOOTHING_INIT_FAIL\n\n# aux\naux 0 0 0 1700 2100 0 0\naux 1 1 2 1300 1700 0 0\naux 2 2 2 1700 2100 0 0\naux 3 40 1 1700 2100 0 0\naux 4 40 0 900 900 0 33\n\n# adjrange\nadjrange 0 0 3 900 2100 29 3 0 0\n\n# vtxtable\nvtxtable bands 8\nvtxtable channels 8\nvtxtable band 1 BOSCAM_A A CUSTOM  5865 5845 5825 5805 5785 5765 5745 5725\nvtxtable band 2 BOSCAM_B B CUSTOM  5733 5752 5771 5790 5809 5828 5847 5866\nvtxtable band 3 BOSCAM_E E CUSTOM  5705 5685 5665 5645 5885 5905 5925 5945\nvtxtable band 4 FATSHARK F CUSTOM  5740 5760 5780 5800 5820 5840 5860 5880\nvtxtable band 5 RACEBAND R CUSTOM  5658 5695 5732 5769 5806 5843 5880 5917\nvtxtable band 6 LOWRACE  L CUSTOM  5362 5399 5436 5473 5510 5547 5584 5621\nvtxtable band 7 BOSCAM   H CUSTOM  5653 5693 5733 5773 5813 5853 5893 5933\nvtxtable band 8 BOSCAM   X CUSTOM  4990 5020 5055 5080 5110 5140 5170 5200\nvtxtable powerlevels 6\nvtxtable powervalues 25 400 800 1500 3000 0\nvtxtable powerlabels 25 400 800 1.5 3.0 0MW\n\n# rxfail\nrxfail 0 h\nrxfail 1 h\nrxfail 2 h\nrxfail 3 h\nrxfail 5 h\n\n# master\nset gyro_lpf1_type = PT2\nset gyro_lpf1_static_hz = 0\nset gyro_lpf2_static_hz = 0\nset dyn_notch_count = 5\nset dyn_notch_q = 250\nset dyn_notch_min_hz = 60\nset gyro_lpf1_dyn_min_hz = 0\nset gyro_lpf1_dyn_max_hz = 150\nset acc_trim_pitch = -2\nset acc_calibration = 14,-15,22,1\nset blackbox_device = NONE\nset dshot_idle_value = 250\nset failsafe_delay = 200\nset failsafe_throttle = 1280\nset vbat_min_cell_voltage = 260\nset vbat_warning_cell_voltage = 300\nset beeper_dshot_beacon_tone = 5\nset yaw_motors_reversed = ON\nset gps_rescue_min_start_dist = 10\nset gps_rescue_return_alt = 40\nset gps_rescue_throttle_max = 2000\nset gps_rescue_throttle_hover = 1350\nset simplified_gyro_filter_multiplier = 30\nset osd_vbat_pos = 6497\nset osd_rssi_pos = 87\nset osd_link_quality_pos = 55\nset osd_tim_2_pos = 14529\nset osd_flymode_pos = 6553\nset osd_throttle_pos = 6370\nset osd_vtx_channel_pos = 33\nset osd_crosshairs_pos = 6381\nset osd_ah_pos = 110\nset osd_current_pos = 6432\nset osd_mah_drawn_pos = 6529\nset osd_motor_diag_pos = 377\nset osd_craft_name_pos = 6186\nset osd_pilot_name_pos = 8353\nset osd_gps_speed_pos = 249\nset osd_gps_lon_pos = 17\nset osd_gps_lat_pos = 0\nset osd_gps_sats_pos = 58\nset osd_home_dir_pos = 72\nset osd_home_dist_pos = 121\nset osd_flight_dist_pos = 344\nset osd_compass_bar_pos = 6155\nset osd_altitude_pos = 6519\nset osd_warnings_pos = 6538\nset osd_avg_cell_voltage_pos = 6465\nset osd_pit_ang_pos = 161\nset osd_rol_ang_pos = 129\nset osd_disarmed_pos = 6283\nset osd_esc_rpm_freq_pos = 216\nset osd_core_temp_pos = 89\nset osd_profile_name_pos = 14465\nset osd_sys_delay_pos = 336\nset osd_sys_lq_pos = 88\nset osd_stat_bitmask = 4472620\nset osd_profile_1_name = !Safe!\nset osd_profile_2_name = !Active!\nset osd_profile_3_name = !!Boom!!\nset osd_displayport_device = AUTO\nset osd_canvas_width = 30\nset osd_canvas_height = 13\nset debug_mode = FFT_FREQ\nset vtx_band = 3\nset vtx_channel = 3\nset vtx_power = 1\nset vtx_freq = 5665\nset vcd_video_system = AUTO\nset craft_name = T-System 15\nset pilot_name = IF SEEN, NO BOOM\n\nprofile 0\n\n# profile 0\nset dterm_lpf1_dyn_min_hz = 41\nset dterm_lpf1_dyn_max_hz = 82\nset dterm_lpf1_dyn_expo = 7\nset dterm_lpf1_type = PT2\nset dterm_lpf1_static_hz = 41\nset dterm_lpf2_static_hz = 0\nset anti_gravity_gain = 35\nset iterm_rotation = ON\nset iterm_relax_type = GYRO\nset iterm_relax_cutoff = 6\nset yaw_lowpass_hz = 1\nset i_pitch = 63\nset d_pitch = 41\nset f_pitch = 93\nset i_roll = 60\nset d_roll = 36\nset f_roll = 90\nset i_yaw = 60\nset f_yaw = 90\nset d_min_roll = 27\nset d_min_pitch = 30\nset feedforward_jitter_factor = 10\nset simplified_i_gain = 75\nset simplified_d_gain = 90\nset simplified_feedforward_gain = 75\nset simplified_dterm_filter_multiplier = 55\n\nprofile 1\n\nprofile 2\n\nprofile 3\n\n# restore original profile selection\nprofile 0\n\nrateprofile 0\n\n# rateprofile 0\nset roll_srate = 35\nset pitch_srate = 35\nset yaw_srate = 35\n\nrateprofile 1\n\nrateprofile 2\n\nrateprofile 3\n\n# restore original rateprofile selection\nrateprofile 0\n\n# end the command batch\nbatch end\n\n# save configuration"
    },
    bf13: {
        id: 'bf13',
        label: '13"',
        badgeText: '13" (bf13)',
        powerBadgeText: '80% power',
        pageTitle: 'Drone Setup Station (13") — Betaflight & BLHeli_32',
        hexFile: 'bf13.hex',
        hexPath: './firmware/bf13.hex',
        script: "# version\n# Betaflight / STM32F7X2 (S7X2) 4.5.1 Dec  2 2024 / 10:06:22 (77d01ba3b) MSP API: 1.46\n# config rev: cb1d3ac\n\n# start the command batch\nbatch start\n\n# reset configuration to default settings\ndefaults nosave\n\nboard_name SPEDIXF722\nmanufacturer_id SPDX\nmcu_id 003c004c3335510b37373437\nsignature \n\n# name: T-System 13\n\n# resources\nresource MOTOR 5 NONE\nresource SERVO 1 A03\nresource SERIAL_TX 2 NONE\nresource SERIAL_RX 2 A02\n\n# feature\nfeature SERVO_TILT\nfeature OSD\nfeature ESC_SENSOR\n\n# serial\nserial 0 64 115200 57600 0 115200\nserial 1 0 115200 57600 0 115200\nserial 4 1024 115200 57600 0 115200\n\n# servo\nservo 0 1000 2000 1500 100 7\n\n# beeper\nbeeper -GYRO_CALIBRATED\nbeeper -RX_LOST\nbeeper -RX_LOST_LANDING\nbeeper -DISARMING\nbeeper -ARMING\nbeeper -ARMING_GPS_FIX\nbeeper -BAT_CRIT_LOW\nbeeper -BAT_LOW\nbeeper -GPS_STATUS\nbeeper -RX_SET\nbeeper -ACC_CALIBRATION\nbeeper -ACC_CALIBRATION_FAIL\nbeeper -READY_BEEP\nbeeper -DISARM_REPEAT\nbeeper -ARMED\nbeeper -SYSTEM_INIT\nbeeper -ON_USB\nbeeper -BLACKBOX_ERASE\nbeeper -CRASH_FLIP\nbeeper -CAM_CONNECTION_OPEN\nbeeper -CAM_CONNECTION_CLOSE\nbeeper -RC_SMOOTHING_INIT_FAIL\n\n# aux\naux 0 0 0 1700 2100 0 0\naux 1 1 2 1300 1700 0 0\naux 2 2 2 1700 2100 0 0\naux 3 40 1 1700 2100 0 0\naux 4 40 0 900 900 0 33\n\n# adjrange\nadjrange 0 0 3 900 2100 29 3 0 0\n\n# vtxtable\nvtxtable bands 8\nvtxtable channels 8\nvtxtable band 1 BOSCAM_A A CUSTOM  5865 5845 5825 5805 5785 5765 5745 5725\nvtxtable band 2 BOSCAM_B B CUSTOM  5733 5752 5771 5790 5809 5828 5847 5866\nvtxtable band 3 BOSCAM_E E CUSTOM  5705 5685 5665 5645 5885 5905 5925 5945\nvtxtable band 4 FATSHARK F CUSTOM  5740 5760 5780 5800 5820 5840 5860 5880\nvtxtable band 5 RACEBAND R CUSTOM  5658 5695 5732 5769 5806 5843 5880 5917\nvtxtable band 6 LOWRACE  L CUSTOM  5362 5399 5436 5473 5510 5547 5584 5621\nvtxtable band 7 BOSCAM   H CUSTOM  5653 5693 5733 5773 5813 5853 5893 5933\nvtxtable band 8 BOSCAM   X CUSTOM  4990 5020 5055 5080 5110 5140 5170 5200\nvtxtable powerlevels 6\nvtxtable powervalues 25 400 800 1500 3000 0\nvtxtable powerlabels 25 400 800 1.5 3.0 0MW\n\n# rxfail - imported from T-System 15\nrxfail 0 h\nrxfail 1 h\nrxfail 2 h\nrxfail 3 h\nrxfail 5 h\n\n# master\n\n# gyro filtering - imported from T-System 15\nset gyro_lpf1_type = PT2\nset gyro_lpf1_static_hz = 0\nset gyro_lpf2_type = PT2\nset gyro_lpf2_static_hz = 0\nset dyn_notch_count = 4\nset dyn_notch_q = 300\nset dyn_notch_min_hz = 35\nset gyro_lpf1_dyn_min_hz = 75\nset gyro_lpf1_dyn_max_hz = 150\n\n# accelerometer - imported from T-System 15\nset acc_trim_pitch = -2\nset acc_calibration = 14,-15,22,1\n\n# blackbox - imported from T-System 15\nset blackbox_device = NONE\n\n# motor and failsafe settings\nset dshot_idle_value = 250\nset failsafe_delay = 200\nset failsafe_throttle = 1280\n\n# battery\nset vbat_min_cell_voltage = 260\nset vbat_warning_cell_voltage = 300\n\n# beacon\nset beeper_dshot_beacon_tone = 5\n\n# motor direction\nset yaw_motors_reversed = ON\n\n# GPS Rescue - imported from T-System 15\nset gps_rescue_min_start_dist = 10\nset gps_rescue_return_alt = 40\nset gps_rescue_throttle_max = 2000\nset gps_rescue_throttle_hover = 1350\n\n# other settings\nset small_angle = 45\nset pid_process_denom = 2\nset simplified_gyro_filter_multiplier = 30\n\n# OSD\nset osd_vbat_pos = 6497\nset osd_rssi_pos = 87\nset osd_link_quality_pos = 55\nset osd_tim_2_pos = 14529\nset osd_flymode_pos = 6553\nset osd_throttle_pos = 6370\nset osd_vtx_channel_pos = 33\nset osd_crosshairs_pos = 6381\nset osd_ah_pos = 110\nset osd_current_pos = 6432\nset osd_mah_drawn_pos = 6529\nset osd_motor_diag_pos = 377\nset osd_craft_name_pos = 6186\nset osd_pilot_name_pos = 8353\nset osd_gps_speed_pos = 249\nset osd_gps_lon_pos = 17\nset osd_gps_lat_pos = 0\nset osd_gps_sats_pos = 58\nset osd_home_dir_pos = 72\nset osd_home_dist_pos = 121\nset osd_flight_dist_pos = 344\nset osd_compass_bar_pos = 6155\nset osd_altitude_pos = 6519\nset osd_warnings_pos = 6538\nset osd_avg_cell_voltage_pos = 6465\nset osd_pit_ang_pos = 161\nset osd_rol_ang_pos = 129\nset osd_disarmed_pos = 6283\nset osd_esc_rpm_freq_pos = 216\nset osd_core_temp_pos = 89\nset osd_profile_name_pos = 14465\nset osd_sys_delay_pos = 336\nset osd_sys_lq_pos = 88\nset osd_stat_bitmask = 4472620\nset osd_profile_1_name = !Safe!\nset osd_profile_2_name = !Active!\nset osd_profile_3_name = !!Boom!!\nset osd_displayport_device = AUTO\nset osd_canvas_width = 30\nset osd_canvas_height = 13\n\n# debug\nset debug_mode = FFT_FREQ\n\n# VTX\nset vtx_band = 3\nset vtx_channel = 3\nset vtx_power = 1\nset vtx_freq = 5665\nset vcd_video_system = AUTO\n\n# craft\nset craft_name = T-System 13\nset pilot_name = IF SEEN, NO BOOM\n\n# PID profile 0 - ORIGINAL T-SYSTEM 13\nprofile 0\n\nset dterm_lpf1_dyn_min_hz = 37\nset dterm_lpf1_dyn_max_hz = 75\nset dterm_lpf1_dyn_expo = 7\nset dterm_lpf1_type = PT3\nset dterm_lpf1_static_hz = 37\nset dterm_lpf2_static_hz = 75\nset anti_gravity_gain = 35\nset iterm_rotation = ON\nset iterm_relax_type = GYRO\nset iterm_relax_cutoff = 6\nset yaw_lowpass_hz = 80\nset motor_output_limit = 80\nset feedforward_jitter_factor = 10\nset simplified_i_gain = 75\nset simplified_d_gain = 75\nset simplified_feedforward_gain = 75\nset simplified_dterm_filter_multiplier = 50\nsimplified_tuning apply\n\nprofile 1\n\nprofile 2\n\nprofile 3\n\n# restore original profile selection\nprofile 0\n\n# rate profile 0 - ORIGINAL T-SYSTEM 13\nrateprofile 0\n\nset roll_srate = 35\nset pitch_srate = 35\nset yaw_srate = 35\n\nrateprofile 1\n\nrateprofile 2\n\nrateprofile 3\n\n# restore original rateprofile selection\nrateprofile 0\n\n# end the command batch\nbatch end\n\n# save configuration"
    }
};

/**
 * Resolves the active preset profile from query parameter or hostname.
 * @param {string} [hostname]
 * @param {string} [search]
 * @returns {typeof PRESET_PROFILES.bf15}
 */
export function resolvePresetProfile(
    hostname = typeof window !== 'undefined' ? window.location.hostname : '',
    search = typeof window !== 'undefined' ? window.location.search : ''
) {
    const param = new URLSearchParams(search).get('preset')?.toLowerCase();
    if (param === 'bf13') return PRESET_PROFILES.bf13;
    if (param === 'bf15') return PRESET_PROFILES.bf15;

    const host = (hostname || '').toLowerCase();
    if (host.startsWith('bf13.') || host === 'bf13') return PRESET_PROFILES.bf13;
    if (host.startsWith('bf15.') || host === 'bf15') return PRESET_PROFILES.bf15;

    return PRESET_PROFILES.bf15;
}

/**
 * Applies the resolved preset profile to the DOM (#presetInput, document.title, #presetProfileBadge).
 * @returns {typeof PRESET_PROFILES.bf15}
 */
export function initPresetProfile() {
    const profile = resolvePresetProfile();

    const presetInput = document.getElementById('presetInput');
    if (presetInput) {
        presetInput.value = profile.script;
    }

    document.title = profile.pageTitle;

    const badge = document.getElementById('presetProfileBadge');
    if (badge) {
        badge.textContent = profile.badgeText;
        badge.title = 'Активний профіль: ' + profile.label;
        badge.classList.toggle('preset-bf15', profile.id === 'bf15');
        badge.classList.toggle('preset-bf13', profile.id === 'bf13');
    }

    const powerBadge = document.getElementById('presetPowerBadge');
    if (powerBadge) {
        if (profile.powerBadgeText) {
            powerBadge.textContent = profile.powerBadgeText;
            powerBadge.style.display = '';
        } else {
            powerBadge.style.display = 'none';
        }
    }

    const dfuProgressText = document.getElementById('dfuProgressText');
    if (dfuProgressText) {
        dfuProgressText.textContent = `Готовий до прошивки (${profile.hexFile})`;
    }

    const btnFlashFirmware = document.getElementById('btnFlashFirmware');
    if (btnFlashFirmware) {
        btnFlashFirmware.title = `Прошити ${profile.hexFile} через WebUSB DFU`;
    }

    return profile;
}
