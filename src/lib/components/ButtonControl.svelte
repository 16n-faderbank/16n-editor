<script lang="ts">
  import { labelForButtonControl, labelForChannel } from "$lib/configuration";
  import { buttonModeNames, fromMidiNote } from "$lib/buttons";
  import type { ButtonControl, Device } from "$lib/types";

  interface Props {
    control: ButtonControl;
    index: number;
    device: Device;
    disableValue?: boolean;
  }

  let { control, index, device, disableValue }: Props = $props();

  // let barHeight = $derived(
  // control.highResolution ? (control.val || 0) >> 7 : control.val,
  // );

  // let overUnderThreshold = $derived(control.highResolution ? 27 << 7 : 27);

  let isOff = $derived(control.channel === 0);

  let modeName = $derived(buttonModeNames[control.mode]);
</script>

<div class="config-column">
  <dl>
    <dt class="index">{labelForButtonControl(device, index)}</dt>
    <dt>Channel</dt>
    <dd class:off={isOff}>{labelForChannel(control.channel)}</dd>
    <dt>Mode</dt>
    <dd title={isOff ? `Off (stored mode: ${modeName})` : undefined}>
      {#if isOff}&nbsp;{:else}{modeName}{/if}
    </dd>

    {#if control.mode == 1}
      <dt>CC</dt>
      <dd title={isOff ? `Off (stored CC: ${control.paramA})` : undefined}>
        {#if isOff}&nbsp;{:else}{control.paramA}{/if}
      </dd>
      <dt>On Value</dt>
      <dd title={isOff ? `Off (stored value: ${control.paramB})` : undefined}>
        {#if isOff}&nbsp;{:else}{control.paramB}{/if}
      </dd>
    {:else}
      <dt>Note Number</dt>
      <dd
        title={isOff
          ? `Off (stored note: ${control.paramA}, ${fromMidiNote(control.paramA)})`
          : undefined}
      >
        {#if isOff}&nbsp;{:else}{control.paramA} ({fromMidiNote(
            control.paramA,
          )}){/if}
      </dd>
      <dt>Velocity</dt>
      <dd
        title={isOff ? `Off (stored velocity: ${control.paramB})` : undefined}
      >
        {#if isOff}&nbsp;{:else}{control.paramB}{/if}
      </dd>
    {/if}
  </dl>
  {#if !disableValue}
    {#if isOff}
      <div class="button-readout off">OFF</div>
    {:else if control.mode == 0}
      <div class="button-readout" class:pressed={control.pressed}></div>
    {/if}
  {/if}
</div>

<style>
  .button-readout {
    height: 30px;
    border: 1px solid black;
    margin: 0 0.5em;
    &.pressed {
      background: black;
    }
    &.off {
      display: flex;
      align-items: center;
      justify-content: center;
      border-color: #ddd;
      background: #ddd;
      color: #767676;
      font-size: 0.75rem;
    }
  }

  dd.off {
    color: #767676;
  }

  .config-column {
    flex: 1;
  }
  dl {
    text-align: center;
  }
  dt {
    font-weight: bold;
    border-top: 1px solid #aaa;
    padding-top: 0.5rem;
    margin-right: 5px;
  }

  dt.index {
    background: #666;
    color: #f0f0f0;
    padding: 0.5rem 0;
  }

  dd {
    padding: 0 0 0.5rem 0;
    border-bottom: 1px solid #aaa;
    margin: 0;
    margin-right: 5px;
  }
</style>
