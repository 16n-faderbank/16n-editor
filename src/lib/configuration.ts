import { gte, lt } from "semver";

import { logger } from "$lib/logger";
import allKnownDevices from "./devices.json";
import { getProcessorForDevice } from "$lib/config-processors";

import type {
  ButtonControl,
  Control,
  ControllerConfiguration,
  Device,
  DeviceCapability,
} from "$lib/types";

export const isEquivalent = (
  configA: ControllerConfiguration,
  configB: ControllerConfiguration,
) => {
  let optionEquivalents =
    configA.ledOn == configB.ledOn &&
    configA.ledFlash == configB.ledFlash &&
    configA.ledFlashAccel == configB.ledFlashAccel &&
    configA.controllerFlip == configB.controllerFlip &&
    configA.midiThru == configB.midiThru &&
    configA.trsMode == configB.trsMode;

  if ("i2cLeader" in configA || "i2cLeader" in configB) {
    optionEquivalents =
      optionEquivalents && configA.i2cLeader == configB.i2cLeader;
  }

  if ("faderMax" in configA || "faderMax" in configB) {
    optionEquivalents =
      optionEquivalents &&
      configA.faderMax == configB.faderMax &&
      configA.faderMin == configB.faderMin;
  }

  let usbEquivalent = true;
  let trsEquivalent = true;

  if (
    configA.usbControls.find((control: Control, i: number) => {
      const otherControl = configB.usbControls[i];
      return (
        control.channel != otherControl.channel ||
        control.cc != otherControl.cc ||
        control.highResolution != otherControl.highResolution
      );
    })
  ) {
    usbEquivalent = false;
  }

  if (
    configA.trsControls.find((control: Control, i: number) => {
      const otherControl = configB.trsControls[i];
      return (
        control.channel != otherControl.channel ||
        control.cc != otherControl.cc ||
        control.highResolution != otherControl.highResolution
      );
    })
  ) {
    trsEquivalent = false;
  }

  let usbButtonsEquivalent = true;
  let trsButtonsEquivalent = true;

  if (
    configA.usbButtonControls &&
    configB.usbButtonControls &&
    configA.usbButtonControls.find((button: ButtonControl, i: number) => {
      const otherButton = configB.usbButtonControls[i];
      return (
        button.channel != otherButton.channel ||
        button.mode != otherButton.mode ||
        button.paramA != otherButton.paramA ||
        button.paramB != otherButton.paramB
      );
    })
  ) {
    usbButtonsEquivalent = false;
  }

  if (
    configA.trsButtonControls &&
    configB.trsButtonControls &&
    configA.trsButtonControls.find((button: ButtonControl, i: number) => {
      const otherButton = configB.trsButtonControls[i];
      return (
        button.channel != otherButton.channel ||
        button.mode != otherButton.mode ||
        button.paramA != otherButton.paramA ||
        button.paramB != otherButton.paramB
      );
    })
  ) {
    trsButtonsEquivalent = false;
  }

  return (
    optionEquivalents &&
    usbEquivalent &&
    trsEquivalent &&
    usbButtonsEquivalent &&
    trsButtonsEquivalent
  );
};

export const toSysexArray = (config: ControllerConfiguration) => {
  const device = deviceForId(config.deviceId);
  const processor = getProcessorForDevice(device);
  return processor.toSysexArray(config, device);
};

export const toDeviceOptionsSysexArray = (config: ControllerConfiguration) => {
  return toSysexArray(config).slice(4, 20);
};

export const toUSBOptionsSysexArray = (config: ControllerConfiguration) => {
  const fullArray = toSysexArray(config);
  const channels = fullArray.slice(20, 36);
  const ccs = fullArray.slice(52, 68);

  const device = deviceForId(config.deviceId);
  if (deviceHasCapability(device, "highResolution", config.firmwareVersion)) {
    const highres = fullArray.slice(84, 87);
    return channels.concat(ccs).concat(highres);
  }

  return channels.concat(ccs);
};

export const toTRSOptionsSysexArray = (config: ControllerConfiguration) => {
  const fullArray = toSysexArray(config);
  const channels = fullArray.slice(36, 52);
  const ccs = fullArray.slice(68, 84);

  const device = deviceForId(config.deviceId);
  if (deviceHasCapability(device, "highResolution", config.firmwareVersion)) {
    const highres = fullArray.slice(87, 90);
    return channels.concat(ccs).concat(highres);
  }

  return channels.concat(ccs);
};

export const configToJsonString = (config: ControllerConfiguration) => {
  const o = { ...config };
  // truncate all controllers to length $length;
  const controllerCount = deviceForId(config.deviceId).controlCount;

  o.usbControls = o.usbControls.splice(0, controllerCount);
  o.usbControls.forEach((c) => delete c.val);

  o.trsControls = o.trsControls.splice(0, controllerCount);

  return JSON.stringify(o, null, 2);
};

export const isConfigForDevice = (
  config: ControllerConfiguration,
  json: ControllerConfiguration,
) => {
  if (json.deviceId != config.deviceId) {
    return `Cannot update - this data file is for a ${
      deviceForId(json.deviceId).name
    }, but you are trying to install it on a ${
      deviceForId(config.deviceId).name
    } `;
  }

  // if(json.firmwareVersion != config.firmwareVersion) {
  //   return(`Cannot update - this data file is for firmware version ${json.firmwareVersion}, but you are trying to install it on a device running firmware version ${config.firmwareVersion}`);
  // }

  return false;
};

const usesChannelZero = (config: ControllerConfiguration) =>
  [
    config.usbControls,
    config.trsControls,
    config.usbButtonControls,
    config.trsButtonControls,
  ].some((controls) => controls?.some((control) => control?.channel === 0));

// Returns an error message if the file turns controls off (channel 0) but the
// connected device can't handle that. `config` must be the connected device's
// configuration: the firmware version in the file may be different.
export const channelZeroImportError = (
  config: ControllerConfiguration,
  json: ControllerConfiguration,
) => {
  const device = deviceForId(config.deviceId) as Device;

  if (
    !usesChannelZero(json) ||
    deviceHasCapability(device, "supportsChannelZero", config.firmwareVersion)
  ) {
    return false;
  }

  const requiredVersion = device.capabilities.supportsChannelZero;
  const problem = `Cannot import - this data file has controls set to "Off" (channel 0)`;

  return requiredVersion
    ? `${problem}, which needs ${device.name} firmware ${requiredVersion} or later. Your device is running ${config.firmwareVersion}; please update its firmware and try again.`
    : `${problem}, which the ${device.name} does not support.`;
};

export const updateFromJson = (
  config: ControllerConfiguration,
  json: ControllerConfiguration,
) => {
  Object.keys(json).forEach((key) => {
    config[key] = json[key];
  });

  return config;
};

export const configFromSysexArray = (data: number[]) => {
  logger("Generating config from", data);

  const deviceId = data[5];
  const firmwareVersion = data[6] + "." + data[7] + "." + data[8];
  const device = deviceForId(deviceId);

  const processor = getProcessorForDevice(device);
  return processor.configFromSysexArray(
    data,
    device,
    deviceId,
    firmwareVersion,
  );
};

export const currentBankFromSysexArray = (data: number[]) => {
  logger("Generating config from", data);

  const deviceId = data[5];
  const device = deviceForId(deviceId);

  const processor = getProcessorForDevice(device);
  if (processor.currentBankFromSysexArray !== undefined) {
    return processor.currentBankFromSysexArray(data);
  }
};

// Most devices are named by their device ID alone; a processor only implements
// displayNameFromSysexArray if it can't be (the 8mu reports one ID for two
// hardware revisions).
export const displayNameFromSysexArray = (data: number[]): string => {
  const device = deviceForId(data[5]);

  const processor = getProcessorForDevice(device);
  if (processor.displayNameFromSysexArray !== undefined) {
    return processor.displayNameFromSysexArray(data);
  }

  return device.name;
};

export const deviceForId = (id: number) => allKnownDevices[id];

export const isUnsupportedLegacy8mu = (
  deviceId: number,
  firmwareVersion: string,
  midiPortNames: string[],
): boolean => {
  return (
    deviceId === 4 &&
    lt(firmwareVersion, "1.5.0") &&
    midiPortNames.some((name) => /8mu/i.test(name))
  );
};

export const deviceHasCapability = (
  device: Device,
  capability: DeviceCapability,
  firmwareVersion: string,
) => {
  if (!device) return;
  if (!device.capabilities[capability]) {
    return false;
  }

  if (device.capabilities[capability] === true) {
    return true;
  }

  return gte(firmwareVersion, device.capabilities[capability]);
};

// Channels are stored as 1-16; 0 means "Off" (send nothing).
export const labelForChannel = (channel: number) =>
  channel === 0 ? "Off" : `${channel}`;

export const availableChannels = (
  device: Device,
  firmwareVersion: string,
  currentChannel: number,
) => {
  const channels = Array.from({ length: 16 }, (_, i) => i + 1);

  // If a control is already off, always list "Off", even if the firmware
  // doesn't support it: otherwise its dropdown would be blank.
  if (
    currentChannel === 0 ||
    deviceHasCapability(device, "supportsChannelZero", firmwareVersion)
  ) {
    return [0, ...channels];
  }

  return channels;
};

export const labelForControl = (device: Device, controlIndex: number) => {
  if (!device.controlLabels) {
    return `Control<br/> ${controlIndex + 1}`;
  }

  return device.controlLabels[controlIndex] || `${controlIndex + 1}`;
};

export const labelForButtonControl = (device: Device, controlIndex: number) => {
  if (!device.buttonControlLabels) {
    return `Button ${controlIndex + 1}`;
  }

  return (
    device.buttonControlLabels[controlIndex] || `Button ${controlIndex + 1}`
  );
};
