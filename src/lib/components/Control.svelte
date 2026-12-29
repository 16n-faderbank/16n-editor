<script lang="ts">
  import { labelForChannel, labelForControl } from "$lib/configuration";
  import type { Control, Device } from "$lib/types";

  interface Props {
    control: Control;
    index: number;
    device: Device;
    disableValue?: boolean;
  }

  let { control, index, disableValue = false, device }: Props = $props();

  let isOff = $derived(control.channel === 0);

  let barHeight = $derived(
    control.highResolution ? (control.val || 0) >> 7 : control.val,
  );

  let overUnderThreshold = $derived(control.highResolution ? 27 << 7 : 27);
</script>

<dl class="config-column">
  <dt class="index">{@html labelForControl(device, index)}</dt>
  <dt>Channel</dt>
  <dd class:off={isOff}>{labelForChannel(control.channel)}</dd>
  <dt>CC</dt>
  <dd title={isOff ? `Off (stored CC: ${control.cc})` : undefined}>
    {#if isOff}
      &nbsp;
    {:else}
      {control.cc}
    {/if}
    {#if control.highResolution && !isOff}
      <span
        class="hires"
        title="This channel is in high-resolution mode, meaning it also uses a 'shadow' CC, 32 above the main CC"
      >
        &amp; {control.cc + 32}
      </span>
    {/if}
  </dd>
  {#if !disableValue}
    <dt>Value</dt>
    <dd class="display">
      <div class="inner">
        {#if isOff}
          <div class="off-bar">OFF</div>
        {:else}
          {#if control.val !== undefined}
            <span
              class={{
                controlval: true,
                highresolution: control.highResolution,
                lowvalue: control.val < overUnderThreshold,
              }}
            >
              {control.val}
            </span>
          {/if}
          <div class="bar" style="height: {barHeight}px"></div>
        {/if}
      </div>
    </dd>
  {/if}
</dl>

<style>
  dl {
    flex: 1;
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

  dd.display {
    height: 150px;
    position: relative;
    padding: 0 0 0.5rem 0;
  }
  .bar {
    background: black;
    display: block;
    width: 35px;
    margin: 0 auto;
  }

  .off-bar {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 35px;
    height: 127px;
    margin: 0 auto;
    background: #ddd;
    color: #767676;
    font-size: 0.75rem;
  }

  dd.off {
    color: #767676;
  }

  .inner {
    bottom: 0.5rem;
    position: absolute;
    width: 100%;
  }

  span.controlval {
    display: block;
    position: absolute;
    color: white;
    padding: 0;
    top: 6px;
    left: 0;
    width: 100%;
  }

  span.highresolution {
    font-size: 0.75rem;
  }

  span.lowvalue {
    top: -20px;
    color: black;
  }
  span.hires {
    opacity: 0.5;
  }
</style>
