(() => {
    const init = async () => {
        const form = document.getElementById('source-form');
        if (!form) return;
        const $ = id => document.getElementById(id);
        const endpoint = '/api/network/source';
        const storageKey = 'ar-network-source-v1';
        const fmt = (value, digits = 6) => Number(value).toFixed(digits);
        const fields = ['src-sk','src-x','src-xr','src-rated','src-uk','src-loss','src-rn','src-r0','src-x0','src-base','src-prefault'];
        let busy = false;
        let lastResult = null;
        const status = (message, kind = '') => { $('src-status').textContent = message; $('src-status').dataset.kind = kind; };
        const modeUI = () => {
            const power = $('src-mode').value === 'power';
            $('src-power-field').hidden = !power;
            $('src-reactance-field').hidden = power;
            $('src-sk').disabled = !power;
            $('src-x').disabled = power;
            $('src-sk').required = power;
            $('src-x').required = !power;
        };
        const fill = c => {
            $('src-mode').value = c.source.mode;
            const values = [c.source.short_circuit_mva,c.source.reactance_ohm,c.source.xr_ratio,c.transformer.rated_mva,c.transformer.uk_percent,c.transformer.loss_kw,c.grounding.neutral_resistance_ohm,c.grounding.r0_ohm,c.grounding.x0_ohm,c.base_mva,c.prefault_pu];
            fields.forEach((id,i) => $(id).value = values[i]);
            modeUI();
        };
        const n = id => $(id).valueAsNumber;
        const collect = () => ({
            source: {mode:$('src-mode').value,voltage_kv:110,short_circuit_mva:n('src-sk'),reactance_ohm:n('src-x'),xr_ratio:n('src-xr')},
            transformer: {primary_kv:110,secondary_kv:24,rated_mva:n('src-rated'),uk_percent:n('src-uk'),loss_kw:n('src-loss'),vector_group:'YNd11'},
            grounding: {method:'zigzag_ngr',neutral_resistance_ohm:n('src-rn'),r0_ohm:n('src-r0'),x0_ohm:n('src-x0')},
            base_mva:n('src-base'),prefault_pu:n('src-prefault'),frequency_hz:50
        });
        const table = (id, rows) => {
            const body = $(id);
            body.replaceChildren();
            rows.forEach(row => {
                const tr = document.createElement('tr');
                row.forEach(value => {const td = document.createElement('td'); td.textContent = value; tr.append(td);});
                body.append(tr);
            });
        };
        const show = result => {
            fill(result.config);
            lastResult = result;
            $('src-i3').textContent = fmt(result.bus_faults_a['3P']/1000,3)+' kA';
            $('src-i2').textContent = fmt(result.bus_faults_a['2P']/1000,3)+' kA';
            $('src-ig').textContent = fmt(result.bus_faults_a['1P-G']/1000,3)+' kA';
            const labels = [['Source – 110 kV','source_110kv'],['Source – 24 kV','source_24kv'],['Transformer – 24 kV','transformer_24kv'],['Positive sequence Z1','positive_sequence'],['Negative sequence Z2','negative_sequence'],['Zero sequence Z0','zero_sequence']];
            table('src-impedances',labels.map(([label,key]) => [label,...['r_ohm','x_ohm','magnitude_ohm','r_pu','x_pu'].map(k=>fmt(result[key][k]))]));
            table('src-summary',[
                ['Source short-circuit power',fmt(result.config.source.short_circuit_mva,3)+' MVA'],
                ['Source fault current at 110 kV',fmt(result.source_fault_current_a/1000,3)+' kA'],
                ['Transformer HV rated current',fmt(result.transformer_rated_current_hv_a,3)+' A'],
                ['Transformer LV rated current',fmt(result.transformer_rated_current_lv_a,3)+' A'],
                ['Base impedance at 110 kV',fmt(result.base.impedance_110kv_ohm,4)+' Ω'],
                ['Base impedance at 24 kV',fmt(result.base.impedance_24kv_ohm,4)+' Ω'],
                ['Base current at 24 kV',fmt(result.base.current_24kv_a,3)+' A'],
                ['24 kV three-phase fault level',fmt(result.bus_fault_level_mva,3)+' MVA']
            ]);
            $('src-results').hidden = false;
            window.networkState = result;
            try { localStorage.setItem(storageKey,JSON.stringify(result.config)); } catch (_) {}
            window.dispatchEvent(new CustomEvent('network:updated',{detail:result}));
            status('Calculation completed. Network parameters applied.','success');
        };
        const request = async (config = null) => {
            if (busy) return;
            busy = true;
            const controls = Array.from(form.elements);
            const disabled = controls.map(el=>el.disabled);
            controls.forEach(el=>el.disabled=true);
            status('Calculating...');
            try {
                const response = await fetch(endpoint, config === null ? {} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(config)});
                const result = await response.json();
                if (!response.ok) throw new Error(result.error || `HTTP ${response.status}`);
                show(result);
            } catch (error) {
                status(error.message+(lastResult?' Last applied configuration remains active.':''),'error');
                $('src-results').hidden = true;
            } finally {
                controls.forEach((el,i)=>el.disabled=disabled[i]);
                modeUI(); busy=false;
            }
        };
        form.addEventListener('input', () => { modeUI(); $('src-results').hidden=true; status('Unsaved changes. Calculate & Apply to update the network.'); });
        form.addEventListener('submit', event => {event.preventDefault(); if (form.reportValidity()) request(collect());});
        $('src-reset').addEventListener('click',()=>request());
        let saved;
        try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch (_) {}
        await request(saved || null);
        if (!lastResult && saved) await request();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init);
    else init();
})();
