const reserved = new Set(
  (
    'abstract as assert async await base bool boolean break byte case catch chan char checked class const continue decimal default defer delegate do double else enum event explicit export extends extern false final finally fixed float for foreach func goto if implements implicit import in instanceof int interface internal is lock long namespace native new nil null object operator out override package params private protected public range readonly record ref return sbyte sealed select short sizeof stackalloc static strictfp string struct super switch synchronized this throw throws transient true try type typeof uint ulong unchecked unsafe ushort using var virtual void volatile when while with yield ' +
    'configure object string integer long boolean short byte float double uuid dateonly timeonly timespan datetime datetimeoffset bigdecimal biginteger localdate localtime localdatetime offsetdatetime list entitytypebuilder modelbuilder dbcontext dbcontextoptions sqlstudiodbcontext sqlstudiomodelconfiguration global system microsoft time tableinfo tablename tableid tablefield idtype fieldstrategy basemapper mapper results result insert update delete options param resultmap ' +
    'con prn aux nul com1 com2 com3 com4 com5 com6 com7 com8 com9 lpt1 lpt2 lpt3 lpt4 lpt5 lpt6 lpt7 lpt8 lpt9'
  ).split(' ')
)

export function validPackage(value: string, go: boolean) {
  if (value.length > 120 || (go && value.includes('.'))) return false
  return value.split('.').every((part) => /^[A-Za-z][A-Za-z0-9_]*$/.test(part) && !reserved.has(part.toLowerCase()))
}

/** Local to a source scope, including case-insensitive zip extraction and name collisions after normalization. */
export function nameAllocator(excluded: readonly string[] = []) {
  const used = new Set(excluded.map((name) => name.toLowerCase()))
  return (raw: string, prefix: string, lower = false) => {
    const words =
      raw
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
        .match(/[A-Za-z0-9]+/g) ?? []
    let base = words
      .map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase())
      .join('')
      .slice(0, 72)
    if (!/^[A-Za-z]/.test(base)) base = prefix + base
    if (lower) base = base[0].toLowerCase() + base.slice(1)
    let name = base
    for (let index = 2; used.has(name.toLowerCase()) || reserved.has(name.toLowerCase()); index++) name = base + index
    used.add(name.toLowerCase())
    return name
  }
}

export function literal(value: string) {
  return JSON.stringify(value).replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029').replaceAll('\ufeff', '\\ufeff')
}
