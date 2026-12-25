<script lang="ts" module>
  export type OutputChoice = {
    id: string;
    label: string;
    selected: boolean;
    disabled: boolean;
    title: string;
    ariaLabel: string;
    onSelect: () => void;
  };
  export type LevelInput = {
    value: number | string;
    error: string;
    disabled: boolean;
    title: string;
    rangeAriaLabel: string;
    numberAriaLabel: string;
    onInput: (event: Event) => void;
    onChange: (event: Event) => void;
  };
  export { outputChoices, levelInput };
</script>

{#snippet outputChoices(items: OutputChoice[], label: string, classic: boolean, profiles = false)}
  <div class={classic ? "classic-segments" : profiles ? "preset-row" : "format-segments"} role="group" aria-label={label}>
    {#each items as item (item.id)}
      <button
        type="button"
        class:active={classic && item.selected}
        class:selected={!classic && item.selected}
        aria-pressed={item.selected}
        disabled={item.disabled}
        title={item.title}
        aria-label={item.ariaLabel}
        onclick={item.onSelect}
      >{item.label}</button>
    {/each}
  </div>
{/snippet}

{#snippet levelInput(level: number, input: LevelInput, classic: boolean, errorId: string)}
  {@const control = {
    min: 1, max: 9, disabled: input.disabled, title: input.title,
    oninput: input.onInput, onchange: input.onChange,
  }}
  <div>
    <div class={classic ? "classic-input classic-custom-level" : "custom-level-row"}>
      <input class="custom-level-range" type="range" value={level} {...control} aria-label={input.rangeAriaLabel} />
      <input
        class="custom-level-number create-option-input"
        class:invalid={Boolean(input.error)}
        type="number"
        value={input.value}
        inputmode="numeric"
        {...control}
        aria-label={input.numberAriaLabel}
        aria-invalid={Boolean(input.error)}
        aria-describedby={input.error ? errorId : undefined}
      />
    </div>
    {#if input.error}
      <small id={errorId} class="custom-level-error" role="status" data-custom-level-error>{input.error}</small>
    {/if}
  </div>
{/snippet}
