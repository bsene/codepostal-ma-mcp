(* Converts the Poste Maroc spreadsheets in data/source to JSON on stdout. Run: npm run data *)
let run cmd =
  let ic = Unix.open_process_in cmd in
  let out = In_channel.input_all ic in
  match Unix.close_process_in ic with
  | Unix.WEXITED 0 -> out
  | _ -> failwith ("command failed: " ^ cmd)

let replace pattern by = Str.global_substitute (Str.regexp pattern) (fun _ -> by)

let unescape s =
  s |> replace "&lt;" "<" |> replace "&gt;" ">" |> replace "&quot;" "\""
  |> replace "&apos;" "'" |> replace "&amp;" "&"

let clean s = s |> unescape |> replace "\\([ \t\r\n]\\|\xc2\xa0\\)+" " " |> String.trim

let search re s from =
  match Str.search_forward re s from with
  | _ -> Some (Str.matched_group 1 s, Str.match_end ())
  | exception Not_found -> None

let elements tag s = List.tl (Str.split_delim (Str.regexp ("<" ^ tag ^ "[ >]")) s)

let text_re = Str.regexp "<t[^>]*>\\([^<]*\\)</t>"
let rec texts ?(from = 0) s =
  match search text_re s from with
  | Some (text, next) -> text ^ texts ~from:next s
  | None -> ""

let ref_re = Str.regexp "r=\"\\([A-Z]+\\)[0-9]+\""
let value_re = Str.regexp "<v>\\([^<]*\\)</v>"
let shared_re = Str.regexp "\\(t=\"s\"\\)"

(* Rows of the first sheet as (column letter, value) lists, header dropped. *)
let rows file =
  let part name = run (Printf.sprintf "unzip -p %s xl/%s" (Filename.quote ("data/source/" ^ file)) name) in
  let strings = part "sharedStrings.xml" |> elements "si" |> List.map (fun s -> texts s) |> Array.of_list in
  let cell c =
    let head = String.sub c 0 (String.index c '>') in
    match search ref_re head 0, search value_re c 0 with
    | Some (column, _), Some (value, _) ->
      let shared = search shared_re head 0 <> None in
      Some (column, clean (if shared then strings.(int_of_string value) else value))
    | _ -> None
  in
  part "worksheets/sheet1.xml" |> elements "row"
  |> List.map (fun row -> List.filter_map cell (elements "c" row))
  |> List.filter (( <> ) [])
  |> List.tl

let json_string s =
  "\"" ^ (s |> replace "\\\\" "\\\\" |> replace "\"" "\\\"") ^ "\""

let object_ fields =
  "{" ^ String.concat "," (List.map (fun (name, value) -> json_string name ^ ":" ^ json_string value) fields) ^ "}"

(* [columns] maps a column letter to a JSON field. A missing cell is an error, not a blank. *)
let records file columns =
  rows file |> List.map (fun row ->
    List.map (fun (column, name) ->
      match List.assoc_opt column row with
      | Some value when value <> "" -> name, value
      | _ -> failwith (Printf.sprintf "%s: no %s in row %s" file name (String.concat "|" (List.map snd row))))
      columns)

let places kind = List.map (fun fields -> object_ (("kind", kind) :: fields))

let () =
  let base = [ "D", "code"; "C", "name"; "B", "province" ] in
  let localities = records "codes-postaux-localites-2018.xlsx" (base @ [ "A", "region" ]) in
  (* Column A of the post office file is an internal Poste Maroc region, not the administrative one. *)
  let post_offices = records "codes-postaux-agences-2018.xlsx" base in
  let cities = records "codes-postaux-des-villes-2018.xlsx" [ "C", "city"; "B", "province"; "A", "region" ] in
  let neighbourhoods =
    records "codes-postaux-quartiers-2018.xlsx" [ "C", "code"; "B", "name"; "A", "city" ]
    |> List.map (fun fields ->
         let city = List.assoc "city" fields in
         match List.find_opt (fun c -> List.assoc "city" c = city) cities with
         | Some c -> fields @ List.remove_assoc "city" c
         | None -> failwith ("no province for city " ^ city))
  in
  places "locality" localities @ places "neighbourhood" neighbourhoods @ places "post_office" post_offices
  |> List.sort_uniq compare
  |> String.concat ",\n"
  |> Printf.printf "[\n%s\n]\n"
