# Converte "export async function nome(fd: FormData)" em ações com estado (act) em arquivos "use server".
import re,sys
SKIP={'enroll','acceptRules','finishOnboarding','signIn','register'}
for p in sys.argv[1:]:
    s=open(p).read()
    names=[n for n in re.findall(r'export async function (\w+)\(fd: FormData\)',s) if n not in SKIP]
    for n in names:
        s=s.replace(f'export async function {n}(fd: FormData)',f'async function {n}Impl(fd: FormData)')
    if names:
        if 'import { act }' not in s:
            s=s.replace('"use server";\n','"use server";\nimport { act } from "@/lib/action";\n',1)
        s+='\n'+'\n'.join(f'export const {n} = act({n}Impl);' for n in names)+'\n'
    open(p,'w').write(s)
    print(p,names)
