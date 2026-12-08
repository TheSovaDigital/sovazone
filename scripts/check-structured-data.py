#!/usr/bin/env python3
"""Check page-specific JSON-LD and shared SovaZone identities; --fix is explicit."""
import argparse, collections, html, json, re
from pathlib import Path
from bs4 import BeautifulSoup
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

BASE = "https://sovazone.com"
ORG_ID, SITE_ID = BASE + "/#organization", BASE + "/#website"
BLOCK = re.compile(r'(<script\b[^>]*\btype=["\x27]application/ld\+json["\x27][^>]*>)([\s\S]*?)(</script\s*>)', re.I)
PAGE_TYPES = {"WebPage","CollectionPage","AboutPage","ContactPage","FAQPage","ItemPage","Blog","BlogPosting","Article","TechArticle","ProfilePage","Product","Service","SoftwareApplication","WebApplication"}
NAME_TYPES = {"WebPage","CollectionPage","AboutPage","ContactPage","FAQPage","ItemPage"}
ARTICLE_TYPES = {"Article","BlogPosting","TechArticle"}
NS = {"s":"http://www.sitemaps.org/schemas/sitemap/0.9"}
MAPS = ["sitemap-pages.xml","sitemap-articles.xml","sitemap-blog.xml","sitemap-usernames.xml","en/sitemap.xml"]

def pagefile(url):
    path=urlsplit(url).path
    return Path("index.html" if path=="/" else "en/index.html" if path=="/en/" else path.lstrip("/")+".html")

def iter_nodes(obj):
    if isinstance(obj, dict):
        if "@type" in obj: yield obj
        for v in list(obj.values()): yield from iter_nodes(v)
    elif isinstance(obj, list):
        for v in obj: yield from iter_nodes(v)

def types(obj):
    t=obj.get("@type",[])
    return set(t if isinstance(t,list) else [t])

def local(url):
    return isinstance(url,str) and url.startswith(BASE+"/")

def norm(url):
    return url.rstrip("/")

def base_id(url):
    return url.split("#",1)[0]

def localized(url):
    return urlsplit(url).path.startswith("/en/") or urlsplit(url).path=="/en"

def item_url(item):
    v=item.get("item")
    return v.get("@id") or v.get("url") if isinstance(v,dict) else v

def read_pages():
    urls=sorted({x.text for f in MAPS for x in ET.parse(f).findall("s:url/s:loc",NS)})
    pages=[]
    for url in urls:
        path=pagefile(url)
        source=path.read_bytes().decode("utf-8")
        title=html.unescape(re.search(r"<title>([\s\S]*?)</title>",source,re.I).group(1)).strip()
        canonical=BeautifulSoup(source,"html.parser").find("link",rel="canonical")
        assert canonical and norm(canonical.get("href",""))==norm(url),path
        blocks=[json.loads(m[2]) for m in BLOCK.finditer(source)]
        assert blocks, f"Missing JSON-LD: {path}"
        pages.append((url,path,source,title,blocks))
    return pages

def shared_entities(pages):
    definitions=collections.defaultdict(list)
    for _,_,_,_,blocks in pages:
        for node in iter_nodes(blocks):
            id_=node.get("@id")
            if id_ in (ORG_ID,SITE_ID):
                definitions[id_].append(node)
    # Use the existing full English About definition as the base, retaining every
    # previously published sameAs URL and both language-specific homepage descriptions.
    about=next(blocks for _,path,_,_,blocks in pages if path.as_posix()=="en/about.html")
    org=dict(next(n for n in iter_nodes(about) if n.get("@id")==ORG_ID))
    site=dict(next(n for n in iter_nodes(about) if n.get("@id")==SITE_ID))
    org["url"]=BASE+"/"
    org["sameAs"]=list(dict.fromkeys(u for n in definitions[ORG_ID] for u in n.get("sameAs",[])))
    org["contactPoint"]={"@type":"ContactPoint","contactType":"customer support","url":"https://t.me/SovaDS","availableLanguage":["en","ru"]}
    # Keep localized descriptions without claiming one language for the shared entity.
    descriptions=[]
    for url,path,_,_,blocks in pages:
        if path.as_posix() not in ("index.html","en/index.html"): continue
        for n in iter_nodes(blocks):
            if n.get("@id")==ORG_ID and isinstance(n.get("description"),str):
                descriptions.append({"@value":n["description"],"@language":"en" if localized(url) else "ru"})
    if descriptions: org["description"]=descriptions
    site["inLanguage"]=["ru-RU","en-US"]
    for id_,target in ((ORG_ID,org),(SITE_ID,site)):
        for n in definitions[id_]:
            unexpected=set(n)-set(target)
            assert not unexpected, f"Unreviewed shared properties {id_}: {unexpected}"
    return {ORG_ID:org,SITE_ID:site}

def update_blocks(url,title,blocks,shared,allurls):
    english=localized(url)
    language="en-US" if english else "ru-RU"
    # Only rewrite the incorrect local identity and matching references. Shared
    # publisher/brand IDs, assets, external URLs and product/offer data stay intact.
    mapping={}
    for n in iter_nodes(blocks):
        if not types(n)&PAGE_TYPES: continue
        for key in ("url","@id"):
            v=n.get(key)
            if local(v) and norm(base_id(v))!=norm(url):
                mapping[base_id(v)]=url
    def rewrite_ref(v):
        if not local(v) or v in shared: return v
        base=base_id(v)
        if base not in mapping: return v
        return mapping[base]+v[len(base):]
    def walk(obj):
        if isinstance(obj,list):
            return [walk(v) for v in obj]
        if not isinstance(obj,dict): return obj
        id_=obj.get("@id")
        if id_ in shared and "@type" in obj:
            return json.loads(json.dumps(shared[id_],ensure_ascii=False))
        result={}
        for k,v in obj.items():
            if k in ("@id","url","mainEntityOfPage") and isinstance(v,str):
                # Cookie policy and homepage have an incorrect @id / url in
                # their own WebPage, but do not change global brand/site URLs.
                result[k]=rewrite_ref(v) if types(obj)&PAGE_TYPES or k=="@id" and "@type" not in obj else v
            else:
                result[k]=walk(v)
        ts=types(obj)
        if ts&PAGE_TYPES and "inLanguage" in result:
            original=result["inLanguage"]
            if isinstance(original,str) and original.split("-")[0].lower()!=language[:2]:
                result["inLanguage"]=language
        if ts&NAME_TYPES and "name" in result:
            result["name"]=title
        if "BreadcrumbList" in ts:
            items=result.get("itemListElement",[])
            for i,item in enumerate(items):
                old=item_url(item)
                if not local(old): continue
                new=old
                if english and not localized(old):
                    new=BASE+"/en/"+old[len(BASE)+1:]
                if i==len(items)-1: new=url
                if new!=old:
                    assert norm(new) in allurls,(url,new)
                    if isinstance(item["item"],dict):
                        key="@id" if "@id" in item["item"] else "url"
                        item["item"][key]=new
                    else: item["item"]=new
        return result
    return walk(blocks)

def check(pages):
    errors=[]
    variants=collections.defaultdict(set)
    for url,path,_,title,blocks in pages:
        english=localized(url)
        lang="en" if english else "ru"
        seen=collections.Counter()
        for n in iter_nodes(blocks):
            ts=types(n)
            id_=n.get("@id")
            if id_: seen[id_]+=1
            if id_ in (ORG_ID,SITE_ID):
                variants[id_].add(json.dumps(n,sort_keys=True,ensure_ascii=False))
                if n.get("url")!=BASE+"/": errors.append((str(path),"shared entity URL",id_))
                if id_==SITE_ID and n.get("inLanguage")!=["ru-RU","en-US"]: errors.append((str(path),"shared site languages",n.get("inLanguage")))
            if ts&PAGE_TYPES:
                v=n.get("url")
                if local(v) and norm(v)!=norm(url): errors.append((str(path),"entity URL",v))
                if local(id_) and norm(base_id(id_))!=norm(url): errors.append((str(path),"entity id",id_))
                lng=n.get("inLanguage")
                if isinstance(lng,str) and lng.split("-")[0].lower()!=lang: errors.append((str(path),"entity language",lng))
                if ts&NAME_TYPES and n.get("name") and n["name"]!=title: errors.append((str(path),"page name",n["name"]))
                if ts&ARTICLE_TYPES:
                    main=n.get("mainEntityOfPage")
                    if isinstance(main,dict): main=main.get("@id") or main.get("url")
                    if local(main) and norm(base_id(main))!=norm(url): errors.append((str(path),"article main entity",main))
            if "BreadcrumbList" in ts:
                items=n.get("itemListElement",[])
                if [x.get("position") for x in items]!=list(range(1,len(items)+1)): errors.append((str(path),"breadcrumb positions",items))
                for i,item in enumerate(items):
                    v=item_url(item)
                    if local(v) and localized(v)!=english: errors.append((str(path),"breadcrumb locale",v))
                    if i==len(items)-1 and local(v) and norm(v)!=norm(url): errors.append((str(path),"breadcrumb target",v))
        for id_,count in seen.items():
            if count>1: errors.append((str(path),"duplicate typed id",id_))
    for id_,values in variants.items():
        if len(values)!=1: errors.append(("global","shared identity definitions differ",id_))
    print("SCHEMA_AUDIT",json.dumps({"pages":len(pages),"shared_variants":{k:len(v) for k,v in variants.items()},"errors":len(errors)},ensure_ascii=False))
    for e in errors: print("SCHEMA_ERROR",json.dumps(e,ensure_ascii=False))
    if errors: raise SystemExit(1)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--fix",action="store_true")
    args=parser.parse_args()
    pages=read_pages()
    if args.fix:
        shared=shared_entities(pages)
        allurls={norm(u) for u,*_ in pages}
        changed=0
        for url,path,source,title,blocks in pages:
            new=update_blocks(url,title,blocks,shared,allurls)
            if new==blocks: continue
            old_iter=iter(blocks)
            new_iter=iter(new)
            def replace(m):
                before,after=next(old_iter),next(new_iter)
                if before==after: return m[0]
                # Safe for embedding as a script element.
                return m[1]+"\n"+json.dumps(after,ensure_ascii=False,indent=2).replace("<",r"\u003c")+"\n"+m[3]
            result=BLOCK.sub(replace,source)
            assert BLOCK.sub("",result)==BLOCK.sub("",source),f"Non-JSON-LD content changed: {path}"
            path.write_text(result,encoding="utf-8")
            changed+=1
            print("SCHEMA_FIXED",path)
        print("SCHEMA_CHANGED_PAGES",changed)
    check(read_pages())

if __name__=="__main__":
    main()
