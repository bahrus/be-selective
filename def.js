import 'assign-gingerly/object-extension.js';

/**
 * Registers be-selective's config with the enhancement registry, so it can be
 * attached programmatically (via `el.enh.set.beSelective` or
 * `el.enh.get(emc)`), without any attribute.
 * @param {Element | undefined} ref - document.body, or a shadow root's host, for a scoped registry
 */
export async function defBeSelective(ref){
    const {default: emc} = await import('./emc.json', {with: {type: 'json'}});
    return await push(ref, emc);
}

async function push(ref, emc){
    const {BeSelective} = await import('./be-selective.js');
    const {enhConfig} = emc;
    enhConfig.spawn = BeSelective;
    enhConfig.customData = emc.customData; // the registry only stores enhConfig, not the full emc
    const registry = ref?.customElementRegistry ?? customElements;
    const {enhancementRegistry} = registry;
    enhancementRegistry.push(enhConfig);
    return enhConfig;
}
