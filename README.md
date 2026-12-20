# node-red-contrib-8d-capa

> **5-Second Live Browser Demo (Zero Install / Zero Signup):** [Try the Interactive 8D CAPA & IATF 16949 Generator](https://qordjr2037-ctrl.github.io/workflow-playbooks/8d-capa/?utm_source=node-red&utm_medium=readme) · [Try 2 Free Shop-Floor SOP Runs (prefilled example, 1 click, no card)](https://4eok.185.8.106.224.sslip.io/tools/workflow-playbooks/n104-try-free/?utm_source=node-red-readme-top)


A Node-RED node that turns failed inspection and checklist results into an **8D / CAPA report draft**.

Feed it gauge readings, PLC/SPC values or operator checklist answers. When a value is outside its limits (or the result is NG / NOK / FAIL / REJECT) it emits a structured 8D draft:

- **D1** team, **D2** problem (what / where / when / how big / is-not, filled from the data)
- **D3** containment checklist (quarantine since last good check, 100% inspect, tag stock, SOP reaction plan)
- **D4** 5 Why and Ishikawa scaffold (gauge R&R, material lot, method / SOP)
- **D6** verification rule, **D7** prevention (SOP / control plan / retraining), **D8** closure
- priority low / medium / high from repeat fails of the same characteristic in a rolling window
- first-pass yield (FPY) on the node status and on passed messages

No credentials, no network calls, no dependencies. History lives in node context.

## Install

Palette Manager: search `8d capa`, or

```
cd ~/.node-red
npm install node-red-contrib-8d-capa
```

## Input

```json
{"line":"L2","station":"OP20","part":"HSG-114","lot":"2412-07","check":"bore diameter",
 "value":25.043,"min":25.000,"max":25.021,"unit":"mm","sop":"SOP-OP20 rev C"}
```

`msg.payload` can also be an array of checks (a whole checklist). A check fails when `value` is outside `min`/`max`, when `pass` is `false`, or when `result` is NG, NOK, FAIL, REJECT or NO-GO.

## Outputs

1. 8D draft (`msg.payload` object with `markdown`, `msg.topic` = 8D id, `msg.priority`) - send it to email, Teams/Slack, a file or your QMS.
2. Passed checks, with `msg.fpy`.

Settings: window size, fails-in-window for high priority, cooldown per characteristic, D1 team names, output format (object, markdown or both).

Example flow: Import > Examples > node-red-contrib-8d-capa > inspection-to-8d.

## Need the SOP itself?

The containment and D7 steps point at the station SOP / work instruction. If you do not have a current one, **LineDoc** writes print-ready SOPs with safety, PPE, quality checkpoints, a reaction plan and operator sign-off from a plain process description: 2 free runs, then US$149/month per plant. 1-click free run with a prefilled CNC example: https://4eok.185.8.106.224.sslip.io/tools/workflow-playbooks/n104-try-free/?utm_source=node-red

## License

MIT - DeskWorks AI
