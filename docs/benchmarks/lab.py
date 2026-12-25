"""Launch this script from the integration checkout. All writes go to a temporary replica."""
from pathlib import Path
import sys, tempfile, os, shutil, asyncio
OUT = Path(__file__).resolve().parent
tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
base = Path(tmp.name)/'backend'
shutil.copytree(OUT.parents[1]/'backend',base,ignore=shutil.ignore_patterns('.env*','*.db*','*.sqlite*','*.log','__pycache__','.venv','venv'))
shutil.copytree(OUT.parents[1]/'contracts',base.parent/'contracts')
os.chdir(base)
sys.path.insert(0,str(base))
os.environ.update(OFFLINE_DEMO_MODE='true', DEVELOPMENT_ORIGINS='http://localhost:8091,http://localhost:5194',
                  CHECKOUT_DB=str(base/'data/isolated.db'),CHAOS_ENABLED='true')
if __name__=='__main__':
    from local_checkout import app,customer,uvicorn
    async def run():
        async with app.router.lifespan_context(app):
            await asyncio.gather(*(uvicorn.Server(uvicorn.Config(
                listener,host='127.0.0.1',port=port,lifespan='off',access_log=False)).serve()
                for listener,port in [(customer,8193),(app,8194)]))
    asyncio.run(run())
